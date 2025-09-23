import type { Route } from './+types/schedule';
import type { AppPage } from './route';
import { ProtectedRoute } from '../components/ProtectedRoute';

export function meta({}: Route.MetaArgs) {
  return [
    { title: 'Schedule - Showrunner' },
    { name: 'description', content: 'View and manage your schedule' },
  ];
}

function Schedule() {
  return (
    <ProtectedRoute>
      <div className="container mt-4">
        <h1>Schedule</h1>
        <p>View and manage your schedule here.</p>
      </div>
    </ProtectedRoute>
  );
}

export const schedulePage: AppPage = {
  path: '/schedule',
  name: 'Schedule',
  pageRoot: <Schedule />,
  description: 'View and manage your schedule',
  showInNav: true,
};

export default Schedule;
