# CLAUDE.md

Guidance for Claude Code in this repo. Endpoints, traceability, business model and known gaps are in [README.md](README.md): read it first, and update it when they change.

**Main rule:** the simplest, most common approach. No magic, hacks or extra machinery.

## Commands

```bash
npm run dev          # nodemon
npx tsc --noEmit     # type check
npm run db:migrate   # apply migrations to the remote database (production), then regenerate src/database.types.ts
npx supabase db query --remote "<sql>"
```

`db push` skips a migration that was already applied: add a new one instead of editing it.

## Architecture

Express + TypeScript, run with `tsx`. Flow: `src/index.ts` → `src/app.ts` → `src/routes/<domain>.ts` → controller.

- Routes are mounted in `app.ts` under `API_PREFIX` (`/api/v1`).
- One controller per domain, in a subfolder with its zod `schemas.ts` when it has several files. Shared schemas: `src/controllers/commons/<topic>-schemas.ts`; the functions they use: `src/controllers/utils.ts`.
- `req.userId`, `req.jti`, `req.token` come from `auth.middleware.ts`.

## Rules

- **RLS:** always `supabaseClient(req.token!)` (the user's JWT). The only exception is `supabaseAdminClient()` (secret key, bypasses RLS), used once in sign-in to upsert the user by wallet, because the user id (the JWT's `sub`) doesn't exist before that. Public data (`canonical_templates`) uses `supabasePublicClient()` (anon, no JWT). Don't use the admin client anywhere else.
- **Users:** `id` is a uuid and is the JWT's `sub`; `wallet` (lowercase, unique) is the sign-in address; `smart_account` (nullable) is the account abstraction address. Policies use `auth.uid()`.
- **Supabase queries:** read the `error`; single rows use `.single()` and one `if (error)`. Rename `error` only when two share a scope (`practiceError`).
- **Error messages:** return `error.message` as is; write our own only when the original isn't enough: no row found (ours + the original: `Farm not found: ${error.message}`), duplicates (`23505` → 409), and business rules (KYC, title deed). Sign-in is public, so its internal errors only go to the server log.
- **Naming:** the same thing has the same column name in every table (`crop`, `tillage_practice`, `boundaries`); add a prefix only to disambiguate (`tillage_area` vs `burn_area`). Request fields are the camelCase of the column. A response key that is a single column keeps its name; only grouped fields (`added`, `details`) get their own key. Controllers that save a record are `register...` (`registerArea`, `registerPracticeClosure`), not `create...`; the DB functions keep `create_...`.
- **Multipart requests:** every field arrives as a string. JSON fields go through `jsonField` (or `boundariesSchema`), numbers through `z.coerce`, booleans through `z.stringbool()`. Optional fields are appended only when filled (never `""`/`null`), so schemas use `.optional()` and a missing key becomes `NULL` in the DB function.
- **Dates:** `_at` suffix, `timestamptz`, ISO datetimes in requests, validated by `pastDatetime` (never in the future). `planted_at` can be before or after `started_at` (mulching before planting is normal). Dates follow the timeline start → check-ins → closure: zod checks only what the body can answer; anything compared with saved rows is checked by the DB triggers on `check_ins`, its child tables and `practice_closures` (by day, `P0001` → 400).
- **Photos:** `photosUpload` (`src/libs/multer.ts`) requires 1 to N photos in `photoList`; `uploadFilesToFolder` / `getSignedUrlsInFolder` (`src/libs/storage.ts`) throw on error. Generate the id first, upload, then insert, so a record never exists without photos.
- **Traceability:** the POST and the GET of a signed record share one field list, the same as its canonical template. The GET can add fields that are not hashed (`created_at`). `signature` lives in the template's root table (`areas`, `check_ins`) and is the only column users can update: a column grant + an RLS policy (own, still null).
- **Area baseline:** one required question per credited action (table in README); `tillage_times` is required and stores `0` for "none" (then `tillage_area` is null; practices/check_ins use null for none); the fertilizer sub-form is conditional (app asks Yes/No; filled = yes, all null = no). Don't add "unknown" enum values or nullable answers.
- **Sub-forms:** no `*_used` booleans. A sub-form is "on" iff its columns are filled; CHECK constraints keep them filled together or all null.
- **Parent/child tables ("table-per-type"):** the child has a composite FK `(practice_id, practice_type)` to the parent's `UNIQUE (id, type)`, with `practice_type` pinned by a CHECK. Parent and child rows are inserted atomically by a DB function (`create_mulching_practice`, `create_mulching_check_in`).
- **One active practice per area:** partial unique index `one_active_practice_per_area` (`area_id WHERE finished_at IS NULL`); 409 on conflict. Records are not editable.
- `tillage_practice` is calculated everywhere (`areas`, `practices`, `check_ins`): `no_till` iff no tillage (`tillage_times` is null, or 0 on `areas`), else `conventional`. Kept as a column because it is the claim; never ask it directly.
- **Unique constraints** use `ALTER TABLE ... ADD CONSTRAINT ... UNIQUE (...)`, not `CREATE UNIQUE INDEX`.
- Don't store derived columns, and every field must matter to the business, the farmer, an auditor and Verra. Verra (VM0042) claims are from memory: flag them for Michael to confirm.
