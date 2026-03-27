# Implementation Plan: Organization Switching & Management

**Branch**: `007-org-switch-management` | **Date**: 2026-03-27 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/007-org-switch-management/spec.md`

## Summary

Add organization switching to the nav bar and build a full org management page. Users can select their active organization from a dropdown on the active org name in the upper-right nav. Producer-admins see a "Manage Organization" option leading to a management page where they can view all members (confirmed + pending), assign roles, add users by email (existing accounts added immediately; unknown emails receive a Resend invitation email with a signed token link), and manage outstanding invitations. The active organization is persisted to `user_preferences` in the DB (migrating away from localStorage). One new PostgreSQL `SECURITY DEFINER` function enables server-side email-to-user-ID lookup without exposing the service role key.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19, React Router 7  
**Primary Dependencies**: Supabase JS v2, React Bootstrap 2, Bootstrap 5, react-icons 5, Resend (NEW — email delivery)  
**Storage**: PostgreSQL via Supabase — existing schema; new SQL migration `17_get_user_id_by_email.sql`  
**Testing**: Jest + React Testing Library (unit/component), Playwright (E2E)  
**Target Platform**: Web — SSR via React Router 7 (`ssr: true`), mobile-responsive  
**Project Type**: Web application (SaaS)  
**Performance Goals**: Org switch < 500ms; page load < 3s on 3G; role change reflected immediately (no page reload)  
**Constraints**: Supabase free tier (<500MB DB, <2GB bandwidth/month); Resend free tier (3,000 emails/month, 100/day); no service role key in client bundle  
**Scale/Scope**: Multi-org multi-user; small team sizes per org (tens of members, not thousands)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. User-Centric Design | ✅ PASS | Core navigation workflow for entertainment professionals; org switching is essential for multi-org producers |
| II. Authentication-First Security | ✅ PASS | All org management routes require auth; `customAccessCheck` gates the management page to `producer-admin` only; non-admins redirected with notification; `get_user_id_by_email` restricted to `authenticated` role only |
| III. Mobile-Responsive Interface | ✅ PASS | All new components use Bootstrap `NavDropdown`, `Table`, `Modal` — responsive by default |
| IV. Offline-First Data Management | ⚠️ PARTIAL | Active org persists to DB (restores on reload); switching requires network. Graceful failure on DB write is fire-and-forget. No offline org management needed — acceptable for this feature |
| V. Real-Time Collaboration | ➖ N/A | Role changes and member additions don't require real-time sync for MVP; polling or page refresh is acceptable |
| VI. Cost-Efficient Architecture | ✅ PASS | Resend free tier (3,000/mo) sufficient; no new infrastructure; SECURITY DEFINER function avoids need for an Edge Function; no additional Supabase compute |
| VII. Test-Driven Development | ✅ PASS | Tests written first per TDD; 100% unit coverage required for new service methods and components |

**Post-Design Re-check**: All gates still pass after Phase 1 design. No violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/007-org-switch-management/
├── plan.md              ← this file
├── research.md          ← Phase 0 complete
├── data-model.md        ← Phase 1 complete
├── quickstart.md        ← Phase 1 complete
├── contracts/
│   └── ui-contracts.md  ← Phase 1 complete
└── tasks.md             ← Phase 2 (created by /speckit.tasks)
```

### Source Code (files touched or created by this feature)

```text
sql/
└── 17_get_user_id_by_email.sql          ← NEW: SECURITY DEFINER function

app/
├── types/
│   └── org-types.ts                     ← no schema changes; types already complete
├── services/
│   └── org-service.ts                   ← MODIFY: add getUserPreferences, upsertUserPreferences,
│                                            getUserIdByEmail, addExistingMember, resendInvitation;
│                                            modify inviteMember (duplicate-invite guard)
├── contexts/
│   └── org-context.tsx                  ← MODIFY: drop localStorage, parallel load, lazy upsert
├── components/
│   └── org-switcher.tsx                 ← MODIFY: add "Manage Organization" option for producer-admin
│   └── __tests__/
│       └── org-switcher.test.tsx        ← NEW (TDD)
└── routes/
    └── org/
        ├── org-members.tsx              ← REPLACE: full management page with ProtectedRoute guard
        └── manage/
            └── components/
                ├── member-list.tsx           ← NEW
                ├── member-row.tsx            ← NEW
                ├── pending-invitee-row.tsx   ← NEW
                ├── add-user-form.tsx         ← NEW
                ├── manage-invite-modal.tsx   ← NEW
                ├── role-assignment-control.tsx ← NEW
                └── __tests__/               ← NEW (TDD for each component above)

app/routes/invite/
└── accept-invite.tsx                    ← MODIFY: extend for unauthenticated new-user flow

__tests__/ (context and service tests)
app/contexts/__tests__/
└── org-context.test.tsx                 ← UPDATE
app/services/__tests__/
└── org-service.test.ts                  ← UPDATE
```

**Structure Decision**: Web application pattern (single repo, React Router 7 SSR). Route-specific components live under `app/routes/org/manage/components/` following the established convention from `app/routes/shows/manage/components/`. All email sending happens in React Router server `action` functions — no new infrastructure required beyond a `RESEND_API_KEY` environment variable.

## Complexity Tracking

No constitution violations. No unjustified complexity.
