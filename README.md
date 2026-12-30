# HempSat backend

Express + TypeScript API (Supabase for data and storage) behind the HempSat app. Farmers register land and log regenerative practices to earn carbon credits (Verra-style methodology).

## Run

```bash
npm run dev          # dev server with nodemon
npm run build        # compile to dist/
npm start            # run compiled output
npm run db:migrate   # apply pending migrations to the remote database, then regenerate src/database.types.ts
```

If the dev server exits right after "Server running on port 3000", kill the stale process: `lsof -ti:3000 | xargs kill -9`.

## API

All routes are prefixed with `/api/v1` and need `Authorization: Bearer <JWT>`, except the ones marked public.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check (public) |
| POST | `/auth/sign-in` | Sign in with a wallet signature (public) |
| POST | `/auth/sign-out` | Invalidate the current session |
| GET | `/users/me` | Own profile |
| PATCH | `/users` | Update identity from KYC: `{ inquiryId }` |
| GET | `/farms`, `/farms/:id` | Own farms, newest first / one farm |
| POST | `/farms` | Register a farm: title deed photos (1–3) + `name`, `boundaries` |
| GET | `/areas/:farmId` | Areas of a farm (summary), newest first |
| POST | `/areas/:farmId` | Register an area: photos (1–4) + land and baseline fields |
| GET | `/areas/:farmId/:areaId` | One area, same response as its POST |
| PATCH | `/areas/:farmId/:areaId/signature` | Save the area's tx hash |
| GET | `/practices/:areaId` | Practices of an area, newest first |
| POST | `/practices/:areaId/mulching` | Start mulching: photos (1–4) + fields |
| GET | `/practices/:areaId/mulching/:practiceId` | Mulching practice detail |
| POST | `/practices/:areaId/mulching/:practiceId/check-ins` | Add a check-in: photos (1–4) + fields |
| GET | `/practices/:areaId/mulching/:practiceId/check-ins` | Its check-ins, newest first |
| | `/practices/:areaId/organic-amendments/...` | Compost & manure: the same four routes as mulching |
| POST | `/practices/:areaId/cover-crops` | Start cover crops & beans: photos (1–4) + fields |
| POST | `/practices/:areaId/:practiceId/closure` | Finish a practice of any type: photos (1–4) + fields |
| GET | `/practices/:areaId/:practiceId/closure` | The closure, same response as its POST |
| PATCH | `/practices/:areaId/:practiceId/closure/signature` | Save the closure's tx hash |
| GET | `/canonical-templates/:tableName` | Which fields of a record are hashed (public) |

### Errors

Always `{ error }`: a text, or for invalid form fields (400) an object with the messages of each field: `{ "error": { "finishedAt": ["Invalid input: expected string, received undefined"] } }`. An expired token also sends `code: "TOKEN_EXPIRED"`.

### Request fields

Requests with photos are multipart: photos go in `photoList`, nested values (`boundaries`, `species`, `tillage`, `fertilizer`, `burning`) as JSON strings, and optional fields are left out when empty. The accepted values are in each `schemas.ts` and in `src/controllers/commons/`.

| Request | Required | Optional |
|---|---|---|
| Area | `name`, `description`, `crop`, `boundaries`, `monthsUnderPractice`, `tillageTimes`, `irrigated`, `residueManagement`, `addedAmendments`, `grewCoverCrops` | `tillageArea` (required if `tillageTimes` > 0), `fertilizerType` + `fertilizerYearlyAmountInKg` (together), `fertilizerOther` |
| Start mulching | `crop`, `startedAt`, `material`, `materialState`, `source`, `mulchAmountInKg`, `coverage` | `plantedAt`, `materialOther`, `sourceDescription`, sub-forms |
| Start compost & manure | `crop`, `startedAt`, `amendmentType`, `moisture`, `source`, `amendmentAmountInKg`, `coverage` | `plantedAt`, `amendmentOther`, `manureAnimal`, `manureAnimalOther`, `sourceDescription`, sub-forms |
| Start cover crops & beans | `crop` (the main crop), `startedAt` (date sown), `species` (a list, at least one), `sowingPattern`, `coverage` | `plantedAt` (required if `sowingPattern` is `with_main_crop`), `speciesOther`, sub-forms |
| Mulching check-in | `checkedAt` | `mulchRemaining` (omitted = none left), `plantedAt`, added mulch (`mulchAddedAt` + the mulch fields, all or none), sub-forms |
| Compost & manure check-in | `checkedAt` | `plantedAt`, applied amendment (`amendmentAddedAt` + the amendment fields, all or none), sub-forms |
| Closure | `finishedAt`, `endReason` | `harvestAt` + `harvestAmountInKg` (together), sub-forms |

- **Sub-forms** `tillage`, `fertilizer`, `burning`: "Did any of these happen?". Sent only if it happened; check-ins and closures also send the date (`at`).
- **"Other" fields** are required when "other" is picked. `manureAnimal` is required for manure, `sourceDescription` when the material was brought in. `speciesOther` is one text for both `other_legume` and `other`.
- **Dates** can't be in the future and follow start → check-ins → closure. A date that doesn't fit answers 400 with a message that names it.
- **One active practice per area:** starting a second one answers 409.
- **Finished practice:** a new check-in answers 409, a second closure 404.

## Traceability

Areas and closures are recorded on chain, so anyone can check that they weren't changed later:

1. **Save:** the POST returns the fields of the record's canonical template + `photoList`.
2. **Record:** the frontend hashes them with the template and the photos' sha256, and the farmer's smart account records the hash on chain (`FarmRecords.record`).
3. **Sign:** the PATCH saves the tx hash as `signature`, only once.
4. **Verify:** the GET returns at least the same as the POST (areas add `created_at`, which is not hashed), so the hash can be rebuilt and compared.

A closure is hashed as its closing check-in (`check_ins`, whose `id` is the on-chain record id) with `practice_closures` as its child. Don't edit a template that is already in use: old hashes would stop matching.

## Business model

Farmers earn credits only for a **change from the baseline** (additionality). Zero/no-till is the highest-value, highest-scrutiny claim. Verra (VM0042) details here come from memory and must be confirmed with Michael.

**Which practices we support.** An action is only offered if it (1) yields the most credits, (2) fastest, (3) is easy, common and needs no special devices, (4) works for any farmer in the world, (5) has start/check-in fields that matter to Verra or the credit business. Rejected: agroforestry (slow), biochar (kiln, separate VM0044), rice AWD (separate methodology), rotational grazing (livestock only), precision fertilizer (devices).

| Main practice (farmer label → `practice_type`) | Sub-practices it registers | Status |
|---|---|---|
| Mulch & keep crop residue → `mulching` | mulching; stop burning crop residue | Implemented |
| Compost & manure → `organic_amendments` | compost/manure; cut synthetic nitrogen | Implemented |
| Cover crops & beans → `cover_crops` | cover crops; legumes fixing nitrogen; intercropping | Start implemented; check-ins future |
| Every practice (shared snapshot and check-in step 2) | no-till / reduced tillage; stop burning; cut synthetic nitrogen | Implemented |

**Baseline.** `areas` stores how the land was farmed before joining (~3 years), with one question per action we credit:

| Credited action | Baseline field(s) on `areas` |
|---|---|
| No-till / reduced tillage | `tillage_times` (0–3, 0 = none), `tillage_area` (null iff 0), `tillage_practice` (calculated like practices), `months_under_practice` |
| Mulch, stop burning residue | `residue_management` (`burned`/`removed`/`left_on_soil`/`plowed_in`) |
| Cut synthetic nitrogen | `fertilizer_type`, `fertilizer_other`, `fertilizer_yearly_amount_in_kg` (kg in a normal year; all null = no chemical fertilizer) |
| Compost & manure | `added_amendments` (usually added compost or manure) |
| Cover crops & beans | `grew_cover_crops` (usually grew a cover crop or beans, between or alongside main crops) |
| Every practice (model input) | `crop`, `irrigated` |

Only cropland is registered: grazing land, flooded rice paddies and recently cleared land are screened by an alert in the app (nothing stored).

### Entities

| Entity | Purpose |
|--------|---------|
| `areas` | Registered land + baseline history |
| `practices` | Day zero of a practice (shared answers) |
| `mulching_practices`, `organic_amendments_practices`, `cover_crops_practices` | Day zero, specific to each practice type |
| `check_ins` | "Since your last check-in" (shared answers); many per practice |
| `mulching_check_ins`, `organic_amendments_check_ins` | Check-in answers specific to each practice type |
| `practice_closures` | How a practice ended and its harvest; points to its closing check-in |
| `canonical_templates` | Which fields of each record are hashed |

Design canvas: https://claude.ai/artifact/CLFRVxxzAUP9cu7knhoGDx

## Authentication and ownership

- **JWT:** `sub` = `users.id` (uuid), `jti` = session id. The wallet address is `users.wallet`.
- **RLS:** every query uses the user's own JWT, so ownership is enforced in the database.
- **Farm ownership:** the KYC identity is compared with the title deed (Peru: ID number; USA: full name).

## Photos

JPG/PNG, up to 5 MB each, in private Supabase buckets (`areas_baseline_photos`, `practices_photos`, `check_ins_photos`) under `{userId}/{recordId}/{file name}`, so file names must be unique per request. Title deeds must also be at least 50 KB and 600 × 900 px. If saving the record fails after the upload, its photos stay in an unused folder (no cleanup job yet).

## Known gaps

- Practices and normal check-ins are not recorded on chain yet.
- Cover crops can only be started and finished: no detail or check-in endpoints yet.
- Material values are guesses from the mockup.
