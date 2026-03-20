# Implementation Plan: Show Instance Performer Timing & Page Cleanup

**Branch**: `005-performer-timing-cleanup` | **Date**: 2026-03-18 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/005-performer-timing-cleanup/spec.md`

## Summary

Add per-performer time inputs to the show instance management card, display a live total runtime, and add a "Discard Changes" button. Simultaneously remove the Schedule, Contacts, and Performers pages along with all code that becomes unused after their removal. The time format is `{n}m` / `{n}h` (e.g., `8m`, `1h`), stored as a TEXT column on `show_instance_performers`. New performers default to `8m`. Discard leverages the existing `savedInstancePerformers` snapshot already maintained by `manage-shows.tsx`.

## Technical Context

**Language/Version**: TypeScript 5.x / React 18 / React Router 7.7  
**Primary Dependencies**: React Router 7, Supabase JS client, Bootstrap 5, React Bootstrap, react-icons, Jest 29, @testing-library/react  
**Storage**: Supabase PostgreSQL (local: `http://127.0.0.1:54321`) — new `performance_time TEXT` column on `show_instance_performers`  
**Testing**: Jest 29 + React Testing Library + @testing-library/user-event; TDD mandatory; 100% unit coverage  
**Target Platform**: Web (React SPA) — mobile-responsive via Bootstrap 5  
**Project Type**: Web application (SPA, show management tool)  
**Performance Goals**: Route navigation < 500ms; real-time total calculation is O(n) on performer count — negligible  
**Constraints**: Bootstrap 5 mobile-first; no premium UI libraries; strict TypeScript; no emoji in UI (react-icons only)  
**Scale/Scope**: Single-user show management; <50 performers per show instance

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Status |
|-----------|-------------|--------|
| I. User-Centric Design | Feature serves show producers directly; time inputs and Discard reduce friction in lineup editing | ✅ PASS |
| II. Authentication-First | All routes remain behind `ProtectedRoute`; no public data exposure introduced | ✅ PASS |
| III. Mobile-Responsive | Time input and total display use Bootstrap layout; EditableList and card use responsive cols | ✅ PASS |
| IV. Offline-First | Timing is computed client-side; no new async dependency for time calculation | ✅ PASS |
| V. Real-Time Collaboration | No regression; existing save/reload flow preserved; no new RT subscriptions needed for this scope | ✅ PASS |
| VI. Cost-Efficient | One additive migration, no new external services | ✅ PASS |
| VII. TDD (NON-NEGOTIABLE) | Tests written before implementation; all changed files have unit tests; 100% coverage target | ✅ PASS — mandatory |

**Post-design re-check**: All gates still pass. The `performance_time` column is additive (no destructive migration). Removed pages and services do not break any remaining authenticated flows.

## Project Structure

### Documentation (this feature)

```text
specs/005-performer-timing-cleanup/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   └── component-contracts.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
app/
├── routes/
│   ├── schedule.tsx                     [DELETE]
│   ├── contacts.tsx                     [DELETE]
│   ├── performers.tsx                   [DELETE]
│   └── routes.ts                        [MODIFY - remove 3 route entries]
│
├── components/
│   ├── nav-bar.tsx                      [MODIFY - remove 3 nav links]
│   ├── calendar-event-card.tsx          [DELETE - only used by schedule.tsx]
│   ├── contact-card.tsx                 [DELETE - only used by contacts.tsx]
│   └── performer-profile-card.tsx       [DELETE - only used by performers.tsx]
│
├── services/
│   ├── shows-service.ts                 [MODIFY - add performance_time to interfaces]
│   ├── calendar-service.ts              [DELETE - only used by schedule.tsx]
│   └── contacts-service.ts             [DELETE - only used by contacts.tsx]
│
└── routes/shows/manage/
    ├── manage-shows.tsx                 [MODIFY - discard handler, time tracking, save integration]
    ├── utils/
    │   └── performance-time.ts          [NEW - parsePerformanceTime, formatTotalRuntime]
    └── components/
        ├── editable-list.tsx            [MODIFY - times + onTimesChange props, time inputs per row, total display]
        └── show-instance-card.tsx       [MODIFY - listTimes, onListTimesChange, onDiscard props]

supabase/
└── migrations/
    └── 20260318020000_add_performance_time.sql  [NEW]

# Test files (co-located with sources)
app/routes/shows/manage/utils/__tests__/
    └── performance-time.test.ts         [NEW]
app/routes/shows/manage/components/__tests__/
    ├── editable-list.test.tsx           [MODIFY - add time input tests]
    └── show-instance-card.test.tsx      [MODIFY - add discard button tests]
app/routes/shows/manage/__tests__/
    ├── manage-shows-user-event.test.tsx [MODIFY - add discard + time flow tests]
    └── manage-shows-performer-integration.test.tsx [MODIFY - add performance_time in save]
app/services/__tests__/
    ├── shows-service.test.ts            [MODIFY - add performance_time field tests]
    ├── calendar-service.test.ts         [DELETE]
    └── contacts-service.test.ts        [DELETE]
app/components/__tests__/
    ├── nav-bar.test.tsx                 [MODIFY - assert removed nav links]
    ├── calendar-event-card.test.tsx     [DELETE]
    ├── contact-card.test.tsx            [DELETE]
    └── performer-profile-card.test.tsx  [DELETE]
```

**Structure Decision**: Single-project web application (React Router 7 SPA). All changes are within the existing `app/` tree. No new top-level directories introduced. New utility file follows existing pattern of co-located utils in route-specific folders.

## Complexity Tracking

No constitution violations. No justification table needed.
