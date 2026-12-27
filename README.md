# HempSat backend

Express + TypeScript API (Supabase for data and storage) behind the HempSat app. Farmers register land and log regenerative practices to earn carbon credits (Verra-style methodology).

## Run

```bash
npm run dev      # dev server with nodemon
npm run build    # compile to dist/
npm start        # run compiled output
```

If the dev server exits right after "Server running on port 3000", kill the stale process: `lsof -ti:3000 | xargs kill -9`.

### Migrations

```bash
npx supabase db push --remote           # apply pending migrations to the remote project
npx supabase db query --linked "<sql>"  # ad-hoc SQL on remote
npx supabase gen types typescript --project-id ceudjsxuqujxktpeftom --schema public > src/database.types.ts
```

Supabase tracks migrations by filename: an edited, already-applied file is skipped, so run the delta with `db query --linked`.

## API

All routes are prefixed with `/api/v1`. Auth = JWT from `/auth/sign-in` (`sub` = wallet address = `users.id`).

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/sign-in` | No | Sign in with wallet signature |
| POST | `/auth/sign-out` | Yes | Invalidate current session |
| GET | `/users/me` | Yes | Own profile |
| PATCH | `/users` | Yes | Update identity from KYC (`{ inquiryId }`) |
| GET | `/farms` | Yes | Own farms, newest first |
| GET | `/farms/:id` | Yes | One farm (own only, via RLS) |
| POST | `/farms` | Yes | Create farm. multipart: `photoList` (1–3 title deeds) + `name` + `boundaries` (JSON string, ≥ 3 `{ latitude, longitude }`) |
| GET | `/areas/:farmId` | Yes | Areas of a farm, newest first. Summary only: `id`, `name`, `description`, `boundaries`, `created_at` |
| GET | `/areas/:farmId/:areaId` | Yes | One area, same response as the POST 201: the fields of the `areas` canonical template + `photoList` (signed URLs; their sha256 is the template's `images`) |
| POST | `/areas/:farmId` | Yes | Add area. multipart: `photoList` (1–4) + `name`, `description`, `crop`, `monthsUnderPractice`, `boundaries`, baseline: tillage in a normal year `tillageTimes` (0–3, 0 = none, stored as 0; 3 = "3 or more") + `tillageArea` (required iff `tillageTimes` > 0, omitted otherwise; `tillage_practice` is calculated, as in practices), `irrigated` (`true`/`false`), `residueManagement` (`burned`/`removed`/`left_on_soil`/`plowed_in`), `addedAmendments`, `grewCoverCrops` (`true`/`false`, "usually"; cover crops include beans alongside the main crop); chemical fertilizer: `fertilizerType` + `fertilizerYearlyAmountInKg` (kg in a normal year) together, or both omitted if none was used; `fertilizerOther` only when type is `other`; 201 returns the same as `GET /areas/:farmId/:areaId` (to hash it) |
| PATCH | `/areas/:farmId/:areaId/signature` | Yes | Last step of adding an area: JSON `{ signature }`, the hash of the tx that recorded the area's canonical hash on chain (`FarmRecords.record`, sent by the smart account from the frontend). Set once (RLS: owner, unsigned; only the `signature` column is updatable); 204 (no body); 400 (not a tx hash) / 404 (not found or already signed) |
| GET | `/canonical-templates/:tableName` | No (public) | the template (`{ table, fields, images }`) the frontend hashes a record with before recording it on chain (e.g. `areas`); 404 if none |
| GET | `/practices/:areaId` | Yes | Practices of an area, newest `started_at` first (card fields) |
| GET | `/practices/:areaId/mulching/:practiceId` | Yes | Mulching practice detail: card fields + `details` (`material`, `material_other`, `mulch_amount_in_kg`, `coverage`) + `photoList`; 404 if not mulching. Each future type gets its own GET next to its POST |
| POST | `/practices/:areaId/mulching` | Yes | Start mulching. multipart: `photoList` (1–10) + `crop`, `startedAt`, `material`, `materialState`, `source`, `mulchAmountInKg`, `coverage`; optional `plantedAt`, `materialOther`, `sourceDescription`, JSON sub-forms `tillage`/`fertilizer`/`burning`. Atomic via `create_mulching_practice`; 409 if the area has an active practice |
| GET | `/practices/:areaId/organic-amendments/:practiceId` | Yes | Compost & manure detail: card fields + `details` (`amendment_type`, `amendment_other`, `manure_animal`, `manure_animal_other`, `moisture`, `source`, `source_description`, `amendment_amount_in_kg`, `coverage`) + `photoList`; 404 if not compost & manure |
| POST | `/practices/:areaId/organic-amendments` | Yes | Start compost & manure. multipart: `photoList` (1–10) + `crop`, `startedAt` (date applied), `amendmentType` (`compost`/`manure`/`other`), `moisture` (`wet`/`dry`), `source`, `amendmentAmountInKg`, `coverage`; `amendmentOther` iff other, `manureAnimal` (`cattle`/`poultry`/`pigs`/`sheep_or_goats`/`other`) iff manure, `manureAnimalOther` iff animal other, `sourceDescription` iff brought in; optional `plantedAt`, JSON sub-forms `tillage`/`fertilizer`/`burning`. Atomic via `create_organic_amendments_practice`; 409 if the area has an active practice |
| GET | `/practices/:areaId/mulching/:practiceId/check-ins` | Yes | Check-ins, newest first: `id`, `checked_at`, `added` (`null` = no mulch added), `mulch_remaining` (`null` = none left). Not paginated; the app numbers them. Empty list if not a mulching practice of that area |
| POST | `/practices/:areaId/mulching/:practiceId/check-ins` | Yes | Add check-in. multipart: `photoList` (1–4) + `checkedAt`; optional `mulchRemaining` (omit = none left), `plantedAt`, added mulch as flat fields (`mulchAddedAt`, `material`, `materialOther`, `materialState`, `source`, `sourceDescription`, `mulchAmountInKg`: all or none), JSON sub-forms `tillage`/`fertilizer`/`burning` (+ `at`). Atomic via `create_mulching_check_in`; 404 / 409 (finished) / 400 (any date before the practice start or after `checkedAt`, `checkedAt` before the last check-in, second planting) |
| GET | `/practices/:areaId/organic-amendments/:practiceId/check-ins` | Yes | Check-ins, newest first: `id`, `checked_at`, `added` (`null` = nothing added; else `amount_in_kg`, `amendment_type`, `amendment_other`, `manure_animal`, `manure_animal_other`), `coverage` (`null` = nothing added). Not paginated; the app numbers them. Empty list if not a compost & manure practice of that area |
| POST | `/practices/:areaId/organic-amendments/:practiceId/check-ins` | Yes | Add check-in. multipart: `photoList` (1–4) + `checkedAt`; optional `plantedAt`, applied amendment as flat fields (`amendmentAddedAt`, `amendmentType`, `moisture`, `source`, `amendmentAmountInKg`, `coverage`: all or none; `amendmentOther`, `manureAnimal`, `manureAnimalOther`, `sourceDescription` with the same iff rules as the start), JSON sub-forms `tillage`/`fertilizer`/`burning` (+ `at`). Atomic via `create_organic_amendments_check_in`; 404 / 409 (finished) / 400 (any date before the practice start or after `checkedAt`, `checkedAt` before the last check-in, second planting) |
| GET | `/practices/:areaId/:practiceId/closure` | Yes | The closure of a practice (any type), same response as the POST 201, to verify its hash; 404 if the practice isn't finished |
| POST | `/practices/:areaId/:practiceId/closure` | Yes | Finish a practice by creating its closure (any type). multipart: `photoList` (1–10) + `finishedAt`, `endReason` (`season_finished`/`crop_failed`/`switching`/`cannot_continue`); optional `harvestAt` + `harvestAmountInKg` (both or none), JSON sub-forms `tillage`/`fertilizer`/`burning` (+ `at`). Writes the closing check-in (dated `finishedAt`), `practice_closures` and `practices.finished_at` atomically via `create_practice_closure`; 201 returns the fields of the `practice_closures` canonical template: the closing check-in + `practice_closures: [closure]` + `photoList` (signed URLs), to hash it; 404 (not found or already finished) / 400 (future date, before the last check-in or the start, tillage/fertilizer/burning before the start, harvest outside the practice or before planting) |
| PATCH | `/practices/:areaId/:practiceId/closure/signature` | Yes | Last step of finishing a practice: JSON `{ signature }`, the tx hash, same rules as areas. Stored in the closing check-in (`check_ins.signature`; its `id` is the on-chain record id); 204 (no body); 400 (not a tx hash) / 404 (no closure or already signed) |
| GET | `/health` | No | Health check |

## Business model

HempSat helps farmers earn carbon credits for regenerative practices. Every stored field must matter to the business, the farmer, an auditor and Verra; derived columns are not kept unless they are the claim being made. Zero/no-till is the highest-value, highest-scrutiny claim. Verra (VM0042) details here come from memory and must be confirmed with Michael.

**Which practices we support.** An action is only offered if it (1) yields the most credits, (2) fastest, (3) is easy, common and needs no special devices, (4) works for any farmer in the world, (5) has start/check-in fields that matter to Verra or the credit business. Rejected: agroforestry (slow), biochar (kiln, separate VM0044), rice AWD (separate methodology), rotational grazing (livestock only), precision fertilizer (devices).

| Main practice (farmer label → `practice_type`) | Sub-practices it registers | Status |
|---|---|---|
| Mulch & keep crop residue → `mulching` | mulching; stop burning crop residue | Start + check-ins implemented |
| Compost & manure → `organic_amendments` | compost/manure; cut synthetic nitrogen | Start + check-ins implemented |
| Cover crops & beans → `cover_crops` | cover crops; legumes fixing nitrogen; intercropping | Future |
| Every practice (shared snapshot and check-in step 2) | no-till / reduced tillage; stop burning; cut synthetic nitrogen | Snapshot implemented |

Credits are only earned for a **change from the baseline** (additionality), so `areas` stores how the land was farmed before joining (~3 years), with one question per action we credit. All are required, and a new area still answers them.

| Credited action | Baseline field(s) on `areas` |
|---|---|
| No-till / reduced tillage | `tillage_times` (0–3, 0 = none), `tillage_area` (null iff 0), `tillage_practice` (calculated like practices), `months_under_practice` |
| Mulch, stop burning residue | `residue_management` (`burned`/`removed`/`left_on_soil`/`plowed_in`) |
| Cut synthetic nitrogen | `fertilizer_type`, `fertilizer_other`, `fertilizer_yearly_amount_in_kg` (kg in a normal year; all null = no chemical fertilizer) |
| Compost & manure | `added_amendments` (usually added compost or manure) |
| Cover crops & beans | `grew_cover_crops` (usually grew a cover crop or beans, between or alongside main crops) |
| Every practice (model input) | `crop`, `irrigated` |

Only cropland is registered: and grazing land, flooded rice paddies and recently cleared land are screened by an alert in the app (nothing stored).

### Entities

| Entity | Purpose | Status |
|--------|---------|--------|
| `areas` | Registered land + baseline history | Implemented |
| `practices` | Shared parent: the baseline / "day zero" of a practice | Implemented |
| `mulching_practices` | Mulching-specific day-zero data | Implemented |
| `check_ins` | Monitoring parent: "Since your last check-in" answers + `planted_at`; many per practice | Implemented (mulching, compost & manure) |
| `mulching_check_ins` | `mulch_remaining` (null = none left) + optional "added mulch" sub-form | Implemented |
| `organic_amendments_practices` | Compost & manure day zero: type, animal, moisture, source, kg, coverage | Implemented |
| `organic_amendments_check_ins` | Optional "applied more compost or manure" sub-form (a row with all nulls = nothing applied) | Implemented |
| `cover_crops_*` | Other children of `practices` / `check_ins` | Future |
| `practice_closures` | How a practice ended: `end_reason`, optional harvest (`harvest_at` + `harvest_amount_in_kg`), the closing `check_in_id` | Implemented |

### Practice snapshot ("Did any of these happen?")

Multi-select; each option has a sub-form filled together or all null (CHECK constraints), with no `*_used` booleans:
- **Tillage:** `tillage_times` (1–3, 3 = "3 or more"), `tillage_area`.
- **Fertilizer:** `fertilizer_type` (`urea`/`npk`/`other`), `fertilizer_amount_in_kg`, `fertilizer_other` when type is `other`.
- **Burning:** `burn_material`, `burn_material_other` when `other`, `burn_area`.
- Compost/manure belongs to the Compost & manure practice's own forms.

`practices.tillage_practice` is calculated, not asked: `no_till` iff no tillage was reported. When tilling happened it is stored as `conventional`, conservatively. `areas` uses the same sub-form and rule, so `areas.tillage_practice` and practice/check-in values compare like for like; `reduced` and `native_fallow` are never stored.

### Mulching fields

`material` (`crop_residue`/`straw_or_hay`/`leaves_and_cuttings`/`other`), `material_state` (`fresh_green`/`dry`), `source` (`this_farm`/`brought_in`), `mulch_amount_in_kg`, `coverage` (`all`/`about_half`/`small_part`). Values are guesses from the mockup.

### Frontend flows

- **Start mulching, 4 steps:** crop + planted → the mulch (+ photos) → since your baseline → review & sign.
- **Add area, 4 steps:** your land (screen, photos, boundary) → today → the last 3 years → confirm & sign.

Design canvas: https://claude.ai/artifact/CLFRVxxzAUP9cu7knhoGDx

## Authentication and ownership

- **JWT:** `sub` = wallet address = `users.id`, `jti` = session id.
- **RLS:** every query uses the user's own JWT; ownership is enforced in the database (areas through their parent farm).
- **Farm ownership check:** KYC identity (`national_id`, `first_name`, `last_name`) is compared with the title deed. Peru compares the ID number; USA compares the normalized full name.
- **Title deed upload:** field `images`, 1–3 JPG/PNG files, 50 KB–5 MB, at least 600 × 900 px. Fields are extracted with `gemini-2.5-flash`.

## Photos

Private Supabase buckets (`areas_baseline_photos`, `practices_photos`, `check_ins_photos`), JPG/PNG, 5 MB each. Path: `{userId}/{id}/{file.originalname}`; file names must be unique per folder. The folder is the link, nothing is stored in the tables. The upload field and the response field are both `photoList`. If the upload fails nothing is created; if the insert fails afterwards the photos stay in an unreferenced folder (no cleanup job yet).

## Known gaps

Material values are guesses; records are not signed yet (the attestation signature was removed; it comes back with account abstraction); cover crops have no endpoints yet.
