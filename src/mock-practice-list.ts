// Response of GET /practices/:areaId (getPracticeListByAreaId), newest started_at first.
// Only the first item is active (finished_at = null), so "Start a new practice" is disabled.
export const practiceListMock = [
  {
    id: "3f9c2a1e-7b4d-4c8e-9a51-2d6f0b8e4c17",
    type: "mulching",
    crop: "maize",
    started_at: "2026-09-15T14:00:00.000Z",
    finished_at: null,
    tillage_practice: "conventional",
    created_at: "2026-09-15T14:05:12.000Z",
  },
  {
    id: "8a2e5d90-1c3f-4b7a-8e62-5f0d9c3b7a24",
    type: "cover_crops",
    crop: "beans",
    started_at: "2026-03-02T13:00:00.000Z",
    finished_at: "2026-08-28T16:30:00.000Z",
    tillage_practice: "no_till",
    created_at: "2026-03-02T13:10:44.000Z",
  },
  {
    id: "c71b4e2d-9f05-4a3c-b8d6-0e2a7f1c5b39",
    type: "organic_amendments",
    crop: "potato",
    started_at: "2025-10-10T15:00:00.000Z",
    finished_at: "2026-02-20T17:00:00.000Z",
    tillage_practice: "reduced",
    created_at: "2025-10-10T15:08:31.000Z",
  },
  {
    id: "5d8f1a6c-2e4b-4f9d-a7c3-9b0e6d2f8a15",
    type: "mulching",
    crop: "hemp",
    started_at: "2025-04-05T12:00:00.000Z",
    finished_at: "2025-09-30T18:00:00.000Z",
    tillage_practice: "no_till",
    created_at: "2025-04-05T12:04:09.000Z",
  },
];
