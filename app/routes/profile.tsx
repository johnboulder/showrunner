import type { Route } from './+types/profile';
import type { AppPage } from './route';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Profile - Showrunner' }, { name: 'description', content: 'User profile page' }];
}

export function Profile() {
  return (
    <div className="container mt-4">
      <h1>Profile</h1>
      <p>Welcome to your profile page.</p>o
    </div>
  );
}

export const profilePage: AppPage = {
  path: '/profile',
  name: 'Profile',
  pageRoot: <Profile />,
  description: 'User profile page',
  showInNav: true,
};

export default Profile;
