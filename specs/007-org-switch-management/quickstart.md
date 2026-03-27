# Quickstart: Organization Switching & Management

**Feature**: 007-org-switch-management  
**Date**: 2026-03-27

---

## Prerequisites

- Local Supabase running (see `LOCAL_SUPABASE_SETUP.md`)
- Node.js dependencies installed: `npm install`
- A test user account with at least one organization (created via `sql/16_default_org_on_signup.sql` trigger)

---

## 1. Apply the New Migration

Run the new SQL migration against your local Supabase instance:

```bash
# From the repo root
supabase db reset  # or apply incrementally:
psql "postgresql://postgres:postgres@localhost:54322/postgres" \
  -f sql/17_get_user_id_by_email.sql
```

Verify the function exists:
```sql
SELECT routine_name FROM information_schema.routines
WHERE routine_schema = 'public' AND routine_name = 'get_user_id_by_email';
```

---

## 2. Configure the Resend API Key

Add the Resend API key to your local environment:

```bash
# .env.local (not committed)
RESEND_API_KEY=re_...your_key_here...
VITE_APP_URL=http://localhost:5173
```

To obtain a free Resend API key: https://resend.com/signup (free tier: 3,000 emails/month).

For local development, Resend will deliver emails to the configured address. Use a test email address you control, or use Resend's sandbox domain `onboarding@resend.dev` as the sender during development.

---

## 3. Run the App

```bash
npm run dev
```

---

## 4. Test Organization Switching

1. Log in as a user who belongs to **multiple organizations** (create a second org for your test user via the DB or seed script)
2. Look at the nav bar upper right — the active org name should appear
3. Click the org name — a dropdown appears listing all orgs
4. Select a different org — the displayed name updates and context switches
5. Refresh the page — the selected org should persist (now reads from `user_preferences` in DB, not localStorage)

---

## 5. Test Org Management Access

1. Log in as a `producer-admin` of an org
2. Open the org dropdown — "Manage Organization" should appear below a divider
3. Click "Manage Organization" — navigates to `/org/{orgId}/members`
4. Log in as a `producer-user` — the "Manage Organization" option should be absent
5. Manually navigate to `/org/{orgId}/members` as a `producer-user` — should redirect to `/` with a notification

---

## 6. Test Adding Users

On the org management page as a `producer-admin`:

**Existing account**:
1. Enter the email address of a user who already has an account but is not in the org
2. Submit — the user should appear in the member list as a confirmed member immediately

**New user (invitation)**:
1. Enter an email address with no existing account
2. Submit — the invited email should appear in the member list with a "Pending" badge
3. Check your Resend dashboard (or the test inbox) — the invitation email should have been sent
4. Click the link in the email — the accept-invite flow should handle sign-up and org membership

**Duplicate checks**:
1. Try adding a user who is already a member — should show an informative message, not add a duplicate
2. Try inviting an email that already has a pending invitation — should show an informative message

---

## 7. Test Role Management

On the org management page:
1. Find a confirmed `producer-user` — change their role to `producer-admin`; list should update immediately
2. As the only `producer-admin`, try changing your own role to `producer-user` — should be blocked with an explanation

---

## 8. Running Tests

```bash
# Unit tests
npm test

# Lint
npm run lint
```

New test files to write (TDD — write before implementation):
- `app/components/__tests__/org-switcher.test.tsx`
- `app/contexts/__tests__/org-context.test.tsx` (update for DB persistence)
- `app/services/__tests__/org-service.test.ts` (update for new methods)
- `app/routes/org/manage/components/__tests__/` (new route-specific components)
