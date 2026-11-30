# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # start dev server with nodemon (auto-restarts on .ts changes)
npm run build    # compile TypeScript to dist/
npm start        # run compiled output
```

If the dev server exits immediately after printing "Server running on port 3000", check for a stale process on port 3000: `lsof -ti:3000 | xargs kill -9`, then restart.

## Architecture

Express app with TypeScript 6, using `tsx` (not `ts-node`) as the runtime.

**Request flow:** `src/index.ts` → `src/app.ts` → route files → controller files

All routes are prefixed with `API_PREFIX` (`/api/v1`) defined in `src/constants.ts`. New routers are mounted in `app.ts` as `app.use(API_PREFIX, someRoutes)`, and each router file owns its specific sub-path (e.g. `router.get("/health", ...)`).

**Convention:** one controller file per domain (`src/controllers/<domain>.controller.ts`), one router file per domain (`src/routes/<domain>.ts`). Controllers handle request/response logic; routers wire paths to controllers. A domain with several files can use a subfolder (`src/controllers/areas/` holds the controller and its zod `schemas.ts`); helpers shared across controllers live in `src/controllers/utils.ts`.

## API Endpoints

### Auth — `src/routes/authentication.ts`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/sign-in` | No | Sign in with wallet signature |
| POST | `/auth/sign-out` | Yes | Invalidate current session |

### Users — `src/routes/users.ts`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/users/me` | Yes | Get own profile |
| PATCH | `/users` | Yes | Update identity from KYC (`{ inquiryId }`) |

### Farms — `src/routes/farms.ts`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/farms` | Yes | List own farms, newest first (`created_at`) |
| GET | `/farms/:id` | Yes | Get single farm by id (own only via RLS) |
| POST | `/farms` | Yes | Create farm — multipart/form-data: `images` (1–3 title deed files) + `name` + `boundaries` (JSON string, ≥ 3 `{ latitude, longitude }` points) |

### Areas — `src/routes/areas.ts`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/areas/:farmId` | Yes | List the areas of a farm, newest first (`created_at`) |
| GET | `/areas/:farmId/:areaId` | Yes | Get one area of a farm, plus `photoList: string[]` (signed URLs) |
| POST | `/areas/:farmId` | Yes | Add area — multipart/form-data: `photoList` (1–10 files) + `name`, `description`, `tillagePractice`, `crop`, `monthsUnderPractice`, `boundaries` (JSON string, ≥ 3 points), `attestationSignature` |

### Practices — `src/routes/practices.ts`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/practices/:areaId` | Yes | List practices of an area, newest `started_at` first (card fields: `id`, `type`, `crop`, `started_at`, `finished_at`, `tillage_practice`, `created_at`) |
| GET | `/practices/:areaId/mulching/:practiceId` | Yes | Mulching practice detail, only what the Practice panel shows: `id`, `type`, `crop`, `started_at`, `finished_at`, `tillage_practice` + `details` (`material`, `material_other`, `mulch_amount_in_kg`, `coverage`) + `photoList: string[]` (signed URLs from `practices_photos/{userId}/{practiceId}`); 404 if the practice isn't mulching. The frontend picks the endpoint from the card's `type`; each future type gets its own GET next to its POST |
| POST | `/practices/:areaId/mulching` | Yes | Start a mulching practice — multipart/form-data: `photoList` (1–10) + step fields (`crop`, `startedAt`, `material`, `materialState`, `source`, `mulchAmountInKg`, `coverage`, `attestationSignature`; optional: `plantedAt` (omitted = not planted yet), `materialOther`, `sourceDescription`, JSON sub-forms `tillage`/`fertilizer`/`burning`). Inserts `practices` + `mulching_practices` atomically via the `create_mulching_practice` DB function; 409 if the area already has an active practice |

### Check-ins — `src/routes/check-ins.ts`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/practices/:areaId/mulching/:practiceId/check-ins` | Yes | Check-ins section of the mulching Practice panel, newest first, the same slots for every practice type: `id`, `checked_at`, `added` (`null` = "No mulch added", else `amount_in_kg`, `material`, `material_other`), `mulch_remaining` (mulching: `all`/`about_half`/`small_part`/`none`). Other types keep `id`, `checked_at`, `added` and return their own status column under its column name. Not paginated, so the app numbers them ("Check-in N" = length − index). Empty list if the practice isn't a mulching practice of that area. Each future type gets its own GET next to this one (`src/controllers/check-ins/<type>/`) |

### Health — `src/routes/health.ts`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Health check |

## Key Design Decisions

**JWT auth:** `sub` claim = wallet address = `users.id`; `jti` = session id. `req.userId`, `req.jti`, `req.token` are set in `auth.middleware.ts`.

**RLS:** All Supabase queries use `supabaseClient(req.token!)` (user's own JWT, not a service role key). Row-Level Security policies enforce ownership at the database level. Never create a service-role client.

**KYC identity fields** (`national_id`, `first_name`, `last_name`, `inquiry_id`) live in the `users` table (1:1 relationship). `updateUserIdentity` calls `fetchKycData` from `src/services/kyc.service.ts` to resolve Persona inquiry data and updates the user's own row.

**Farm ownership validation (`createFarm`):**
- Fetches user's `national_id`, `first_name`, `last_name` — returns 400 if KYC not yet completed.
- Peru (`PE`): compares `national_id` against `owner_id` extracted from deed.
- USA: compares normalized full name (words sorted alphabetically) against `owner_name` from deed — handles name-order mismatches between data sources.

**Title deed image upload:**
- Field name: `images` (defined in `src/libs/multer.ts` as `TITLE_DEEDS_FIELD`)
- Count: 1–3 files
- Format: JPG or PNG only
- File size: 50 KB min, 5 MB max
- Dimensions: minimum 600 × 900 px (short side × long side); no upper bound
- Middleware chain: `authMiddleware` → `titleDeedUploadMiddleware` → controller

**AI extraction (`src/services/title-deed.service.ts`):** Uses `gemini-2.5-flash` with `thinkingBudget: 0` (disabled to avoid consuming output tokens on reasoning). Strips non-digit characters from `owner_id` after extraction to normalize labels like "D.N.I. 47990300" → "47990300".

**Unique constraints (not indexes):** `users.national_id`, `users.inquiry_id`, `farms.parcel_id` all use `ALTER TABLE ... ADD CONSTRAINT ... UNIQUE (...)` — not `CREATE UNIQUE INDEX`.

**`boundaries` (farms and areas):** Stored as `jsonb` (array of `{ latitude, longitude }`, at least 3 points). Requests are `multipart/form-data`, so every field arrives as a string: `boundariesSchema` in `src/controllers/utils.ts` parses the JSON text before validating, and numeric fields such as `monthsUnderPractice` use `z.coerce`. Farms also keep `name` and `address` (the deed's location text).

**Areas:** An area belongs to a farm via `farm_id`. Its RLS policies check ownership through the parent farm (`farms.user_id = auth.jwt() ->> 'sub'`). Baseline fields (`tillage_practice` enum, `crop`, `months_under_practice`, `attestation_signature`) are mandatory.

**Area photos (Supabase Storage):**
- Bucket `areas_baseline_photos` (private, JPG/PNG, 5 MB limit). Object path: `{userId}/{areaId}/{file.originalname}` — file names must be unique within an area (no upsert).
- Upload: `photosUpload` in `src/libs/multer.ts` (shared by areas and practices) is used directly as route middleware (field `photoList`, max 10 files, 5 MB each, JPG/PNG). `addNewAreaInFarm` generates the area id (`randomUUID`), uploads the photos to `{userId}/{areaId}/` first, then inserts the area with that id — so an area never exists without photos.
- Helpers in `src/libs/storage.ts`: `uploadFilesToFolder` (returns `true` if all uploads succeeded) and `getSignedUrlsInFolder` (lists a folder, returns an array of 1-hour signed URLs; throws on storage errors).
- Storage RLS (migration `*_areas_baseline_photos_policies.sql`): INSERT/SELECT allowed only when the first folder of the path equals the JWT `sub`. Nothing is persisted in the `areas` table for photos — the folder is the link.
- **Photo naming standard:** the upload field and the response field are both `photoList` (`string[]` of signed URLs in GET responses), in every endpoint that sends or returns photos.
- If the upload fails, nothing is created. If the insert fails after the upload, the photos stay in a folder no area points to (harmless; no cleanup job yet).

## Business Model: Carbon-Credit Practices

HempSat helps farmers earn carbon credits (Verra-style methodology) for regenerative practices. Every field stored must be relevant to the business, the customer (farmer), an auditor and Verra — don't keep columns that can be derived from others unless they are the claim being signed; zero/no-till is the highest-value, highest-scrutiny claim.

**Which practices we support (selection rules):** an action is only offered if it (1) yields the greatest possible carbon credits, (2) in the shortest possible time, (3) is easy, common among farmers and needs no special devices, (4) is available to any farmer in the world (Peru, India, Africa…), and (5) every start/check-in field is relevant to Verra or the credit business. Each main practice has its own start and check-in forms, so only a few are built. Rejected by these rules: agroforestry (slow, credits from years 3–5), biochar (kiln, separate VM0044), rice AWD (rice only, separate methodology), rotational grazing (livestock only), precision fertilizer (devices).

**Main practices (the picker, `practice_type` enum) and the sub-practices each one registers.** A main practice's forms also record its sub-practices, so one flow covers several actions:
| Main practice (farmer label → enum) | Sub-practices it registers | Status |
|---|---|---|
| Mulch & keep crop residue → `mulching` | mulching; stop burning crop residue (residue stays on the soil) | Start implemented, check-ins future |
| Compost & manure → `organic_amendments` | compost/manure; cut synthetic nitrogen (compost replaces part of the urea/NPK) | Future |
| Cover crops & beans → `cover_crops` | cover crops; legumes fixing nitrogen (species list); intercropping (sown with the main crop) | Future |
| Every practice (shared snapshot and check-in step 2) | no-till / reduced tillage; stop burning; cut synthetic nitrogen, re-measured over time | `practices` snapshot implemented |

Sub-practices are not columns or tables of their own: they come from the shared "Did any of these happen?" answers and from each type's own fields. Credits are only earned for a **change from the baseline** (additionality), so `areas` still needs a ~3-year history (crops, plowing, fertilizer, burning, compost/manure, irrigation); that is the biggest open gap. Farmer-facing names are the labels above; the DB enum values stay `mulching`, `organic_amendments`, `cover_crops`.

**Entity split — each entity has one purpose:**
| Entity | Purpose | Status |
|--------|---------|--------|
| `areas` | Registered land baseline (tillage, crop, months under practice, photos) | Implemented |
| `practices` | Shared parent: the **baseline / "day zero"** of a practice on an area | Implemented |
| `mulching_practices` | Child of `practices` with mulching-specific day-zero data | Implemented |
| `check_ins` | **Monitoring** parent: shared "Since your last check-in" answers (tillage, fertilizer, burning, each with its `_at` date) + `planted_at` + signature; many per practice | Table implemented (no endpoints yet) |
| `mulching_check_ins` | Child of `check_ins` (`check_in_id` unique, composite FK `(check_in_id, practice_type)`): `mulch_remaining` (`all`/`about_half`/`small_part`/`none`) + optional "added mulch" sub-form (`mulch_added_at`, `material`, `material_state`, `source`, `mulch_amount_in_kg`, filled together); inserted with `check_ins` by the `create_mulching_check_in` DB function | Table applied; function fix pending push (no POST endpoint yet) |
| `organic_amendments_check_ins`, `cover_crops_check_ins` | Other children of `check_ins` | Future |
| `practice_closures` | **End** of a practice | Future |
| `organic_amendments_practices`, `cover_crops_practices` | Other children of `practices` (`practice_type` enum already lists them) | Future |

**Rules:**
- Only one active practice per area (`one_active_practice_per_area`: partial unique index on `area_id WHERE finished_at IS NULL`). `finished_at` is set atomically when the practice is closed.
- Parent/child ("table-per-type"): `mulching_practices (practice_id, practice_type)` → composite FK to `practices (id, type)` (backed by `UNIQUE (id, type)`); `practice_type` is pinned to `'mulching'` by a CHECK, so a mulching row can't point at another type of practice.
- Practices are signed once with a single `attestation_signature`; the record is not editable after signing.
- **Naming:** a column that holds the same thing (same type and meaning) has the same name in every table — `crop`, `tillage_practice`, `attestation_signature`, `boundaries`; add a prefix only when needed to disambiguate (`tillage_area` vs `burn_area`). Request fields are the camelCase of the column (`crop`, `tillagePractice`, `attestationSignature`).
- `crop` (areas and practices) is a `text` column validated by the shared `cropSchema` in `src/controllers/utils.ts` (the frontend renders it as a select).
- Practice photos live in the private `practices_photos` bucket (`{userId}/{practiceId}/…`); nothing is stored in the table. A practice has exactly one row in its type's child table (`practice_id` is unique there).
- **Response keys:** a response key that is a single column keeps the column's name (`mulch_remaining`, not `coverage`); only grouped fields (`added`, `details`) get a key of their own.
- **Optional request fields:** the frontend appends an optional field only when the farmer filled it — never `""`, `null` or `undefined` (FormData would send the text). Schemas use `.optional()`; the controller passes the value straight through, and a missing key becomes `NULL` in the DB function (`jsonb_populate_record`).
- Date columns use the `_at` suffix (`planted_at`, `started_at`, `finished_at`) and are `timestamptz`, same as `created_at`; requests send ISO datetimes (`2026-10-08T16:07:00.000Z`) and the frontend renders the day in the viewer's timezone.

**`practices` baseline snapshot ("Did any of these happen?" — multi-select):** The farmer can check any combination (e.g. Plowed + Fertilizer); each option has its own sub-form, and "None of these" clears the others. There are no `*_used` booleans: an option is checked iff its sub-form columns are filled, and CHECK constraints keep each sub-form's columns filled together or all null:
- Tillage: `tillage_times` (1–3, 3 = "3 or more"), `tillage_area` (`coverage_level`).
- Fertilizer: `fertilizer_type` (`urea`/`npk`/`other`), `fertilizer_amount_in_kg`; `fertilizer_other` (product name) required when type is `other`.
- Burning: `burn_material` (`crop_residue`/`weeds_or_brush`/`other`), `burn_material_other` (what it was; required when material is `other`), `burn_area`.
- Compost/manure is **not** asked in the mulching start flow nor in `check_ins`; it belongs to the Compost & manure practice's own start and check-in forms.

**Tillage classification:** `practices.tillage_practice` uses the same `tillage_practice` enum as `areas.tillage_practice` (same type, same name) (`conventional`/`reduced`/`no_till`; `native_fallow` is rejected for practices). It is **calculated, not asked**: `no_till` iff no tillage was reported (`tillage_times is null`), enforced by `CHECK ((tillage_times is null) = (tillage_practice = 'no_till'))`. It is kept as an explicit column because it is the claim the farmer signs. When tilling happened, the controller currently stores `conventional`, conservatively (a future submit function may pick `reduced`): partial-area tillage must not be classed more favorably than the evidence supports. Compare against `areas.tillage_practice` to detect baseline changes.

**`mulching_practices` fields:** `material` (`crop_residue`/`straw_or_hay`/`leaves_and_cuttings`/`other`, + `material_other`), `material_state` (`fresh_green`/`dry`), `source` (`this_farm`/`brought_in`, + `source_description` when brought in), `mulch_amount_in_kg` (every mass is stored in kg, like `fertilizer_amount_in_kg`; the frontend converts tonnes), `coverage` (`all`/`about_half`/`small_part`). Mulch photos are not designed yet (likely the same storage-folder pattern as area photos).

**Frontend flow (gluestack UI), 4 steps:** 1) crop + planted yes/no + `planted_at`; 2) the mulch (+ photos); 3) since your baseline (multi-select with sub-forms, calculated "counts as" tillage banner); 4) review & sign with wallet. Design canvas: https://claude.ai/artifact/CLFRVxxzAUP9cu7knhoGDx

**Known gaps / open decisions:** `mulch_material`/`material_state` values are guesses from the mockup; no check-in or closure endpoints yet; the backend does not verify `attestationSignature`; `planted_at` is not checked against `started_at` or future dates. After a schema change run `npx supabase db push --remote`, then regenerate types (`npx supabase gen types typescript --project-id ceudjsxuqujxktpeftom --schema public > src/database.types.ts`).

## Migrations

```bash
npx supabase db push --remote  # apply pending migrations to remote (newer CLI defaults to the local Docker stack without --remote)
npx supabase db query --linked "<sql>"  # run ad-hoc SQL on remote (requires --linked; default targets local Docker)
```

Supabase tracks applied migrations by filename. If a file was already applied and then edited locally, `db push` will skip it — run the delta manually via `db query --linked`.
