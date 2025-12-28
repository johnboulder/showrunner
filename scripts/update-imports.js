import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Map of old names to new names
const renameMap = {
  // Services
  'contactsService': 'contacts-service',
  'performerService': 'performer-service',
  'roleService': 'role-service',
  'calendarService': 'calendar-service',

  // Components
  'SupabaseLoginPage': 'supabase-login-page',
  'PasswordResetPage': 'password-reset-page',
  'PerformerProfileCard': 'performer-profile-card',
  'ContactCard': 'contact-card',
  'ProtectedRoute': 'protected-route',
  'CalendarEventCard': 'calendar-event-card',
  'NavBar': 'nav-bar',
  'LoginPage': 'login-page',

  // Contexts
  'SupabaseAuthContext': 'supabase-auth-context',
  'RoleContext': 'role-context',

  // Tests
  'AuthComponents': 'auth-components',
};

function updateImportsInFile(filePath) {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let updated = false;

    // Update imports for each renamed file
    for (const [oldName, newName] of Object.entries(renameMap)) {
      // Match import statements with the old name
      const patterns = [
        // From paths like '../components/OldName'
        new RegExp(`from\\s+['"]([^'"]*/)${oldName}(['"])`, 'g'),
        // From paths like '~/components/OldName'
        new RegExp(`from\\s+['"]([^'"]*/)${oldName}(['"])`, 'g'),
        // Mock paths like '../services/OldName'
        new RegExp(`\\(['"]([^'"]*/)${oldName}(['"])\\)`, 'g'),
        // Require paths
        new RegExp(`require\\(['"]([^'"]*/)${oldName}(['"])\\)`, 'g'),
      ];

      for (const pattern of patterns) {
        if (pattern.test(content)) {
          content = content.replace(pattern, (match, prefix, quote) => {
            return match.replace(oldName, newName);
          });
          updated = true;
        }
      }
    }

    if (updated) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`✓ Updated: ${filePath}`);
      return true;
    }
    return false;
  } catch (error) {
    console.error(`Error processing ${filePath}:`, error.message);
    return false;
  }
}

function walkDirectory(dir, callback) {
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      if (!file.includes('node_modules') && !file.includes('.git')) {
        walkDirectory(filePath, callback);
      }
    } else if (file.endsWith('.ts') || file.endsWith('.tsx') || file.endsWith('.js') || file.endsWith('.jsx')) {
      callback(filePath);
    }
  }
}

console.log('Starting import update process...\n');

const appDir = path.join(__dirname, '..', 'app');
let filesUpdated = 0;

walkDirectory(appDir, (filePath) => {
  if (updateImportsInFile(filePath)) {
    filesUpdated++;
  }
});

console.log(`\n✓ Complete! Updated ${filesUpdated} file(s)`);

