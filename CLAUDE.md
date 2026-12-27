# CLAUDE.md

Guidance for Claude Code in this repo. Endpoints, business model, entities and photo rules are in [README.md](README.md): read it first, and update it when they change.

## Commands

```bash
npm run dev      # nodemon
npm run build    # tsc to dist/
npm start
npm run db:migrate   # db:push (apply migrations) then db:types (regenerate src/database.types.ts)
npx supabase db push --remote   # apply migrations (newer CLI defaults to local Docker without --remote)
npx supabase db query --linked "<sql>"
npx supabase gen types typescript --project-id ceudjsxuqujxktpeftom --schema public > src/database.types.ts
```

If the dev server exits right after "Server running on port 3000": `lsof -ti:3000 | xargs kill -9`. If an applied migration was edited locally, `db push` skips it: run the delta with `db query --linked`. After a schema change: push, then regenerate types.

## Architecture

Express + TypeScript 6, run with `tsx` (not `ts-node`). Flow: `src/index.ts` → `src/app.ts` → route file → controller.

- Routes are prefixed with `API_PREFIX` (`/api/v1`, `src/constants.ts`). Mount new routers in `app.ts` with `app.use(API_PREFIX, routes)`; each router owns its sub-path.
- One controller and one router per domain (`src/controllers/<domain>.controller.ts`, `src/routes/<domain>.ts`). A domain with several files gets a subfolder (`src/controllers/areas/`: controller + zod `schemas.ts`). Schemas shared across flows: `src/controllers/commons/<topic>-schemas.ts` (`land`, `mulching`, `amendment`); the functions they use (`jsonField`, `pastDatetime`, `add...Rules`): `src/controllers/utils.ts`.
- `req.userId`, `req.jti`, `req.token` come from `auth.middleware.ts`.

## Rules

- **RLS:** always `supabaseClient(req.token!)` (the user's JWT). The only exception is `supabaseAdminClient()` (secret key, bypasses RLS), used once in sign-in to upsert the user by wallet, because the user id (the JWT's `sub`) doesn't exist before that. Public data (`canonical_templates`) uses `supabasePublicClient()` (anon, no JWT). Don't use the admin client anywhere else.
- **Users:** `id` is a uuid and is the JWT's `sub`; `wallet` (lowercase, unique) is the sign-in address; `smart_account` (nullable) is the account abstraction address. Policies use `auth.uid()`.
- **Unique constraints** use `ALTER TABLE ... ADD CONSTRAINT ... UNIQUE (...)`, not `CREATE UNIQUE INDEX`.
- **Multipart requests:** every field arrives as a string. JSON fields go through `jsonField` (or `boundariesSchema`), numbers through `z.coerce`, booleans through `z.stringbool()`. Optional fields are appended only when filled (never `""`/`null`), so schemas use `.optional()` and a missing key becomes `NULL` in the DB function.
- **Naming:** the same thing has the same column name in every table (`crop`, `tillage_practice`, `boundaries`); add a prefix only to disambiguate (`tillage_area` vs `burn_area`). Request fields are the camelCase of the column. A response key that is a single column keeps its name; only grouped fields (`added`, `details`) get their own key. Controllers that save a record are `register...` (`registerArea`, `registerPracticeClosure`), not `create...`; the DB functions keep `create_...`.
- **Dates:** `_at` suffix, `timestamptz`, ISO datetimes in requests, validated by `pastDatetime` (never in the future). `planted_at` can be before or after `started_at` (mulching before planting is normal). Dates follow the timeline start → check-ins → closure: zod checks only what the body can answer; anything compared with saved rows is checked by the DB triggers on `check_ins`, its child tables and `practice_closures` (by day, `P0001` → 400).
- **Area baseline:** one required question per credited action (table in README); `tillage_times` is required and stores `0` for "none" (then `tillage_area` is null; practices/check_ins use null for none); the fertilizer sub-form is conditional (app asks Yes/No; filled = yes, all null = no). Areas are cropland only. Don't add "unknown" enum values or nullable answers.
- **Sub-forms:** no `*_used` booleans. A sub-form is "on" iff its columns are filled; CHECK constraints keep them filled together or all null.
- **Parent/child tables ("table-per-type"):** the child has a composite FK `(practice_id, practice_type)` to the parent's `UNIQUE (id, type)`, with `practice_type` pinned by a CHECK. Parent and child rows are inserted atomically by a DB function (`create_mulching_practice`, `create_mulching_check_in`).
- **One active practice per area:** partial unique index `one_active_practice_per_area` (`area_id WHERE finished_at IS NULL`); 409 on conflict. Records are not editable (no attestation signature for now: it comes back with account abstraction).
- **Traceability:** the frontend hashes a record with its `canonical_templates` row (+ photo sha256s) and records it on chain from the smart account; the tx hash is saved as the record's `signature`, in the template's root table (`areas`; closures: the closing check-in in `check_ins`, with `practice_closures` as child). The only update users can do: plain `.update({ signature })`, allowed by a column grant (`grant update (signature)`) + an RLS policy (own, still null).
- **Photos:** field and response key are `photoList`; upload with `photosUpload` (`src/libs/multer.ts`) and `uploadFilesToFolder` / `getSignedUrlsInFolder` (`src/libs/storage.ts`). Generate the id first, upload, then insert, so a record never exists without photos.
- `crop` is `text`, validated by `cropSchema` (`src/controllers/commons/land-schemas.ts`).
- `tillage_practice` is calculated everywhere (`areas`, `practices`, `check_ins`): `no_till` iff no tillage (`tillage_times` is null, or 0 on `areas`), else `conventional`. Kept as a column because it is the claim; never ask it directly.
- Don't store derived columns, and every field must matter to the business, the farmer, an auditor and Verra. Verra (VM0042) claims are from memory: flag them for Michael to confirm.

## Known gaps

Material values are guesses; practices and normal check-ins are not signed yet.
