#!/bin/bash

# Script to rename all camelCase files to kebab-case in the app directory
# Run from project root

cd "$(dirname "$0")/.."

echo "Starting camelCase to kebab-case conversion..."
echo ""

# Services
echo "=== Renaming Service Files ==="
[ -f app/services/contactsService.ts ] && git mv app/services/contactsService.ts app/services/contacts-service.ts && echo "✓ contacts-service.ts"
[ -f app/services/performerService.ts ] && git mv app/services/performerService.ts app/services/performer-service.ts && echo "✓ performer-service.ts"
[ -f app/services/roleService.ts ] && git mv app/services/roleService.ts app/services/role-service.ts && echo "✓ role-service.ts"
[ -f app/services/calendarService.ts ] && git mv app/services/calendarService.ts app/services/calendar-service.ts && echo "✓ calendar-service.ts"

# Service Tests
echo ""
echo "=== Renaming Service Test Files ==="
[ -f app/services/__tests__/showsService.test.ts ] && git mv app/services/__tests__/showsService.test.ts app/services/__tests__/shows-service.test.ts && echo "✓ shows-service.test.ts"
[ -f app/services/__tests__/calendarService.test.ts ] && git mv app/services/__tests__/calendarService.test.ts app/services/__tests__/calendar-service.test.ts && echo "✓ calendar-service.test.ts"
[ -f app/services/__tests__/contactsService.test.ts ] && git mv app/services/__tests__/contactsService.test.ts app/services/__tests__/contacts-service.test.ts && echo "✓ contacts-service.test.ts"
[ -f app/services/__tests__/performerService.test.ts ] && git mv app/services/__tests__/performerService.test.ts app/services/__tests__/performer-service.test.ts && echo "✓ performer-service.test.ts"
[ -f app/services/__tests__/roleService.test.ts ] && git mv app/services/__tests__/roleService.test.ts app/services/__tests__/role-service.test.ts && echo "✓ role-service.test.ts"

# Components
echo ""
echo "=== Renaming Component Files ==="
[ -f app/components/SupabaseLoginPage.tsx ] && git mv app/components/SupabaseLoginPage.tsx app/components/supabase-login-page.tsx && echo "✓ supabase-login-page.tsx"
[ -f app/components/PasswordResetPage.tsx ] && git mv app/components/PasswordResetPage.tsx app/components/password-reset-page.tsx && echo "✓ password-reset-page.tsx"
[ -f app/components/PerformerProfileCard.tsx ] && git mv app/components/PerformerProfileCard.tsx app/components/performer-profile-card.tsx && echo "✓ performer-profile-card.tsx"
[ -f app/components/ContactCard.tsx ] && git mv app/components/ContactCard.tsx app/components/contact-card.tsx && echo "✓ contact-card.tsx"
[ -f app/components/ProtectedRoute.tsx ] && git mv app/components/ProtectedRoute.tsx app/components/protected-route.tsx && echo "✓ protected-route.tsx"
[ -f app/components/CalendarEventCard.tsx ] && git mv app/components/CalendarEventCard.tsx app/components/calendar-event-card.tsx && echo "✓ calendar-event-card.tsx"
[ -f app/components/NavBar.tsx ] && git mv app/components/NavBar.tsx app/components/nav-bar.tsx && echo "✓ nav-bar.tsx"
[ -f app/components/LoginPage.tsx ] && git mv app/components/LoginPage.tsx app/components/login-page.tsx && echo "✓ login-page.tsx"

# Component Tests
echo ""
echo "=== Renaming Component Test Files ==="
[ -f app/components/__tests__/ProtectedRoute.test.tsx ] && git mv app/components/__tests__/ProtectedRoute.test.tsx app/components/__tests__/protected-route.test.tsx && echo "✓ protected-route.test.tsx"
[ -f app/components/__tests__/CalendarEventCard.test.tsx ] && git mv app/components/__tests__/CalendarEventCard.test.tsx app/components/__tests__/calendar-event-card.test.tsx && echo "✓ calendar-event-card.test.tsx"
[ -f app/components/__tests__/ContactCard.test.tsx ] && git mv app/components/__tests__/ContactCard.test.tsx app/components/__tests__/contact-card.test.tsx && echo "✓ contact-card.test.tsx"
[ -f app/components/__tests__/AuthComponents.test.tsx ] && git mv app/components/__tests__/AuthComponents.test.tsx app/components/__tests__/auth-components.test.tsx && echo "✓ auth-components.test.tsx"
[ -f app/components/__tests__/NavBar.test.tsx ] && git mv app/components/__tests__/NavBar.test.tsx app/components/__tests__/nav-bar.test.tsx && echo "✓ nav-bar.test.tsx"
[ -f app/components/__tests__/SupabaseLoginPage.test.tsx ] && git mv app/components/__tests__/SupabaseLoginPage.test.tsx app/components/__tests__/supabase-login-page.test.tsx && echo "✓ supabase-login-page.test.tsx"
[ -f app/components/__tests__/PerformerProfileCard.test.tsx ] && git mv app/components/__tests__/PerformerProfileCard.test.tsx app/components/__tests__/performer-profile-card.test.tsx && echo "✓ performer-profile-card.test.tsx"
[ -f app/components/__tests__/PasswordResetPage.test.tsx ] && git mv app/components/__tests__/PasswordResetPage.test.tsx app/components/__tests__/password-reset-page.test.tsx && echo "✓ password-reset-page.test.tsx"

# Contexts
echo ""
echo "=== Renaming Context Files ==="
[ -f app/contexts/SupabaseAuthContext.tsx ] && git mv app/contexts/SupabaseAuthContext.tsx app/contexts/supabase-auth-context.tsx && echo "✓ supabase-auth-context.tsx"
[ -f app/contexts/RoleContext.tsx ] && git mv app/contexts/RoleContext.tsx app/contexts/role-context.tsx && echo "✓ role-context.tsx"

# Context Tests
echo ""
echo "=== Renaming Context Test Files ==="
[ -f app/contexts/__tests__/SupabaseAuthContext.test.tsx ] && git mv app/contexts/__tests__/SupabaseAuthContext.test.tsx app/contexts/__tests__/supabase-auth-context.test.tsx && echo "✓ supabase-auth-context.test.tsx"
[ -f app/contexts/__tests__/RoleContext.test.tsx ] && git mv app/contexts/__tests__/RoleContext.test.tsx app/contexts/__tests__/role-context.test.tsx && echo "✓ role-context.test.tsx"

echo ""
echo "=== File Renaming Complete! ==="
echo ""
echo "Next step: Update all import statements..."
echo "Run: node scripts/update-imports.js"

