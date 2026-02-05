import { type RouteConfig, route, index } from '@react-router/dev/routes';

export default [
  index('routes/_index.tsx'),
  route('/login', 'routes/login.tsx'),
  route('/auth/verify', 'routes/auth/verify.tsx'),
  route('/auth/callback', 'routes/auth/callback.tsx'),
  route('/auth/reset-password', 'routes/auth/reset-password.tsx'),
  route('/shows', 'routes/shows/shows.tsx'),
  route('/shows/:showId/manage', 'routes/shows/manage/manage-shows.tsx'),
  route('/profile', 'routes/profile.tsx'),
  route('/schedule', 'routes/schedule.tsx'),
  route('/contacts', 'routes/contacts.tsx'),
  route('/performers', 'routes/performers.tsx'),
  route('/role-demo', 'routes/role-demo.tsx'),
  route('/admin/users', 'routes/admin/users.tsx'),
] satisfies RouteConfig;
