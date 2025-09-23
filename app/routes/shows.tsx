import type { Route } from './+types/shows';
import type { AppPage } from './route';
import { ProtectedRoute } from '../components/ProtectedRoute';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Shows - Showrunner' }, { name: 'description', content: 'Manage your shows' }];
}

function Shows() {
  return (
    <ProtectedRoute>
      <div className="container mt-4">
        <h1>Shows</h1>
        <p>Manage and view your shows here.</p>
      </div>
    </ProtectedRoute>
  );
}

export const showsPage: AppPage = {
  path: '/shows',
  name: 'Shows',
  pageRoot: <Shows />,
  description: 'Manage your shows',
  showInNav: true,
};

export default Shows;
