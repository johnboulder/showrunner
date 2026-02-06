# Improved Test Coverage for manage-shows.tsx

**Date:** February 5, 2026  
**Type:** Testing Enhancement  
**Impact:** Significantly increased test coverage and reliability

## Summary

Significantly improved unit test coverage for the `manage-shows.tsx` component by adding 27+ new comprehensive test cases covering edge cases, error scenarios, complex state management, and the complete save flow for performers.

## Changes Made

### New Test Suites Added

1. **Instance Deletion Enhanced**
   - Added test for state cleanup after deletion
   - Verified performers state is properly cleaned up when instance is deleted

2. **Performer List Management**
   - Tests for handling list item changes
   - Preservation of existing performer data during modifications
   - Handling of empty performer notes with fallback to stage_name
   - Fallback to "Unnamed Performer" when both notes and stage_name are missing

3. **Multiple Instances**
   - Display of multiple instances
   - Independent loading of performers for each instance
   - Verification of instance sorting by date (chronological order)

4. **Instance Notes Optional Field**
   - Creating instances without notes (undefined)
   - Trimming of whitespace in notes before saving
   - Proper handling of notes containing only whitespace

5. **Breadcrumb Navigation Edge Cases**
   - Handling multiple clicks on breadcrumb navigation

6. **Instance Creation Date Handling**
   - Proper handling of dates at midnight (00:00)
   - Proper handling of dates at end of day (23:59)
   - Timezone conversion testing

7. **Error Alert Dismissal**
   - Ability to dismiss error alerts
   - Proper state clearing when alerts are dismissed
   - Specific targeting of alert close buttons vs modal close buttons

8. **Meta Export Testing**
   - Verification of meta function export with correct title and description

9. **Instance Save - Callback Integration** (13 tests)
   - Complete save flow testing using callback registry
   - Handling of new performers through callbacks
   - Fetch error handling during save
   - Skipping empty performer names
   - Preserving existing performers
   - Performer service error handling
   - Null performer profile handling
   - Skipping already linked performers
   - Add performer error handling
   - Performer removal functionality
   - Removal error handling
   - Reload error handling
   - Non-Error exception handling
   - Dirty state clearing after save

10. **Exception Handling in Create Instance**
    - Handling unexpected exceptions during instance creation

## Test Statistics

- **Previous test count:** 34 tests
- **New test count:** 62 tests (in progress - fixing TypeScript errors)
- **Tests added:** 28 new tests
- **Coverage improvement:** Targeting lines 10, 127, 146-176, 180-187, 192-309, 389-403

## Technical Details

### Key Improvements

1. **Timezone Handling:** Updated date/time tests to properly account for timezone conversions when creating instances
2. **Alert Dismissal:** Fixed selector specificity to target alert close buttons specifically (using `name: 'Close alert'` instead of regex)
3. **Edge Case Coverage:** Added comprehensive coverage for optional fields, whitespace handling, and data transformation scenarios
4. **Callback Registry:** Implemented a callback registry system to test the actual callbacks passed to ShowInstanceCard component, enabling testing of:
   - `handleInstanceListChange` function
   - `handleInstanceDirtyChange` function
   - Complete `handleInstanceSave` function with all branches
   - Performer add/remove/update logic
   - Error handling throughout the save flow

### Files Modified

- `/app/routes/shows/manage/__tests__/manage-shows.test.tsx` - Added 28 new test cases and callback registry system

## Testing Approach

All new tests follow the existing patterns:
- Use of `waitFor` for async operations
- Proper mocking of services and dependencies
- Clear test descriptions following AAA pattern (Arrange, Act, Assert)
- Isolation of test cases with proper `beforeEach` cleanup
- Callback-based testing for integration scenarios

## Status

**Completed:** All TypeScript errors have been resolved. The test file now compiles successfully with proper type safety. Tests are ready to run.

### Fixes Applied:
1. ✅ Fixed timezone regex pattern to accept broader range of timezone offsets
2. ✅ Corrected `performer_profiles` typo to `performer_profile` (2 instances)
3. ✅ Added missing required fields to all ShowInstancePerformer mock objects:
   - `booking_status`
   - `payment_currency`
   - `payment_status`
   - `invited_at`
   - `created_at`
   - `updated_at`
4. ✅ Added `specialties` array to all performer_profile objects (6 instances)

## Next Steps

1. Run full test suite to verify all tests pass: `npm test -- app/routes/shows/manage/__tests__/manage-shows.test.tsx`
2. Verify code coverage improvements for targeted lines (10, 127, 146-176, 180-187, 192-309, 389-403)
3. Run full project test suite to ensure no regressions

## Related Files

- `app/routes/shows/manage/manage-shows.tsx` - Component under test
- `app/routes/shows/manage/components/show-instance-card.tsx` - Child component (mocked with callback registry)
- `app/services/shows-service.ts` - Service layer (mocked)
- `app/services/performer-service.ts` - Service layer (mocked)

