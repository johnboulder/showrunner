# showrunner Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-03-18

## Active Technologies
- TypeScript (latest) with React 19.1 + React Router 7.7 + React Bootstrap 2.10, Bootstrap 5.3, Supabase JS 2.58, react-icons 5.5 (006-org-producer-roles)
- PostgreSQL via Supabase (local dev port 54322, Postgres v17), RLS-enforced (006-org-producer-roles)
- [e.g., Python 3.11, Swift 5.9, Rust 1.75 or NEEDS CLARIFICATION] + [e.g., FastAPI, UIKit, LLVM or NEEDS CLARIFICATION] (007-org-switch-management)
- [if applicable, e.g., PostgreSQL, CoreData, files or N/A] (007-org-switch-management)
- TypeScript 5 (strict), React 19, React Router 7 + Supabase JS v2, React Bootstrap 2, Bootstrap 5, react-icons 5, Resend (NEW — email delivery) (007-org-switch-management)
- PostgreSQL via Supabase — existing schema; new SQL migration `17_get_user_id_by_email.sql` (007-org-switch-management)

- TypeScript 5.x / React 18 / React Router 7.7 + React Router 7, Supabase JS client, Bootstrap 5, React Bootstrap, react-icons, Jest 29, @testing-library/react (005-performer-timing-cleanup)

## Project Structure

```text
backend/
frontend/
tests/
```

## Commands

npm test; npm run lint

## Code Style

TypeScript 5.x / React 18 / React Router 7.7: Follow standard conventions

## Recent Changes
- 007-org-switch-management: Added TypeScript 5 (strict), React 19, React Router 7 + Supabase JS v2, React Bootstrap 2, Bootstrap 5, react-icons 5, Resend (NEW — email delivery)
- 007-org-switch-management: Added [e.g., Python 3.11, Swift 5.9, Rust 1.75 or NEEDS CLARIFICATION] + [e.g., FastAPI, UIKit, LLVM or NEEDS CLARIFICATION]
- 006-org-producer-roles: Added TypeScript (latest) with React 19.1 + React Router 7.7 + React Bootstrap 2.10, Bootstrap 5.3, Supabase JS 2.58, react-icons 5.5


<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
