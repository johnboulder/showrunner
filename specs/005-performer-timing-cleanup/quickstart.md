# Quickstart: Show Instance Performer Timing & Page Cleanup

**Feature**: 005-performer-timing-cleanup  
**Branch**: `005-performer-timing-cleanup`

---

## Prerequisites

- Node.js 18+
- Local Supabase running: `./scripts/start-supabase.sh`
- All unit tests green: `npm test`

---

## 1. Set Up the Environment

```bash
# Ensure you're on the feature branch
git checkout 005-performer-timing-cleanup

# Install dependencies (if not already done)
npm install

# Start local Supabase
./scripts/start-supabase.sh
```

---

## 2. Apply the Database Migration

```bash
# Apply the new performance_time column migration
supabase db push
# OR apply directly:
supabase migration up
```

Verify the column exists:

```sql
-- In Supabase Studio (http://localhost:54323) or psql:
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'show_instance_performers'
  AND column_name = 'performance_time';
-- Expected: performance_time | text | 8m
```

---

## 3. Run the Application

```bash
npm run dev
# Open http://localhost:5173
```

---

## 4. Verify the Feature

### Page Removal (FR-010, FR-011, FR-012)
1. Open the nav bar — confirm "Schedule", "Contacts", "Performers" links are gone
2. Navigate to `/schedule`, `/contacts`, `/performers` — confirm not-found response

### Performer Timing (FR-001 through FR-006)
1. Navigate to a show's manage page (`/shows/:id/manage`)
2. Open a show instance card
3. Add a performer — confirm their time input shows `8m`
4. Add a second performer with `20m` — total should show `28m`
5. Add a third performer with `1h` — total should show `1h 28m`
6. With 3× `20m` performers — total should show `1h`
7. Remove all performers — total should show `0h`

### Discard Changes (FR-007, FR-008, FR-009)
1. Edit a show instance card (add/remove a performer or change a time)
2. Confirm both "Save Changes" and "Discard Changes" appear
3. Click "Discard Changes" — confirm card reverts to saved state without page reload

---

## 5. Run Tests

```bash
# Unit tests (should be green, 100% coverage for changed files)
npm test

# Optional: integration tests (requires .env.integration)
npm run test:integration
```

---

## 6. Key Files Changed

| File | Change |
|------|--------|
| `supabase/migrations/20260318020000_add_performance_time.sql` | NEW — adds `performance_time TEXT` column |
| `app/routes/shows/manage/utils/performance-time.ts` | NEW — `parsePerformanceTime`, `formatTotalRuntime` |
| `app/routes/shows/manage/utils/__tests__/performance-time.test.ts` | NEW — unit tests for utils |
| `app/routes/shows/manage/components/editable-list.tsx` | MODIFIED — `times` + `onTimesChange` props |
| `app/routes/shows/manage/components/show-instance-card.tsx` | MODIFIED — `listTimes`, `onListTimesChange`, `onDiscard` props |
| `app/routes/shows/manage/manage-shows.tsx` | MODIFIED — discard handler, time tracking, save integration |
| `app/services/shows-service.ts` | MODIFIED — `performance_time` field in interfaces |
| `app/routes.ts` | MODIFIED — remove schedule/contacts/performers routes |
| `app/components/nav-bar.tsx` | MODIFIED — remove 3 nav links |
| `app/routes/schedule.tsx` | DELETED |
| `app/routes/contacts.tsx` | DELETED |
| `app/routes/performers.tsx` | DELETED |
| `app/services/calendar-service.ts` | DELETED |
| `app/services/contacts-service.ts` | DELETED |
| `app/components/calendar-event-card.tsx` | DELETED |
| `app/components/performer-profile-card.tsx` | DELETED |
| `app/components/contact-card.tsx` | DELETED |
| Associated test files for deleted items | DELETED |
