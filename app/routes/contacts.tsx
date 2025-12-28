import type { Route } from './+types/contacts';
import type { AppPage } from './route';
import { ProtectedRoute } from '../components/protected-route';

export function meta({}: Route.MetaArgs) {
  return [
    { title: 'Contacts - Showrunner' },
    { name: 'description', content: 'Manage your contacts' },
  ];
}

function Contacts() {
  return (
    <ProtectedRoute>
      <div className="container mt-4">
        <h1>Contacts</h1>
        <p>Manage your contacts here.</p>
      </div>
    </ProtectedRoute>
  );
}

export const contactsPage: AppPage = {
  path: '/contacts',
  name: 'Contacts',
  pageRoot: <Contacts />,
  description: 'Manage your contacts',
  showInNav: true,
};

export default Contacts;
