# showrunner Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-02-05

## Active Technologies
- TypeScript with React Router 7 + React Router, Supabase, Bootstrap 5, React Bootstrap (002-fine-grained-authorization)

## Project Structure
```
app/
  components/        # Reusable UI components
    __tests__/       # Component tests
  config/            # Configuration files
    __tests__/
  contexts/          # React contexts
    __tests__/
  routes/            # React Router routes
    __tests__/
    shows/
      manage/
        components/  # Route-specific components
          __tests__/
  services/          # API service layers
    __tests__/
  types/             # TypeScript type definitions
public/              # Static assets
sql/                 # Database migration scripts
supabase/            # Supabase configuration
scripts/             # Build and utility scripts
```

## Commands
npm test; npm run lint

## Code Style

### Naming Conventions
- **File names**: Always use kebab-case (e.g., `show-instance-card.tsx`, `manage-shows.tsx`)
- **Class names**: Always use CamelCase (e.g., `ShowInstanceCard`, `EditableList`)
- **No export-only index files**: Export components directly from their files, not through index.ts/tsx files

### Testing
- Test files are located in `__tests__/` folders co-located with the source files
- Test file naming: `component-name.test.tsx` or `service-name.test.ts`
- Always run tests after making changes to verify functionality

### UI Components
- Use `react-icons` for all icons (never use emoji characters)
- Use Bootstrap 5 and React Bootstrap for styling
- Component props should be properly typed with TypeScript interfaces

### File Renaming
- **Always use the `rename-file.js` script when renaming files**
- Usage: `node scripts/rename-file.js <file-path>`
- Example: `node scripts/rename-file.js app/components/MyComponent.tsx`
- The script automatically:
  1. Renames the file to kebab-case
  2. Updates all import statements across the project
  3. Updates all jest.mock() paths in test files
  4. Uses `git mv` when in a git repository

### Database
- Use PostgreSQL TEXT type instead of VARCHAR
- SQL migration scripts are numbered sequentially in `/sql` directory
- Always test migrations on local Supabase instance before deploying

## Recent Changes
- 002-fine-grained-authorization: Added TypeScript with React Router 7 + React Router, Supabase, Bootstrap 5, React Bootstrap
- Established kebab-case naming convention for all files
- Added comprehensive test coverage for manage-shows functionality

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->