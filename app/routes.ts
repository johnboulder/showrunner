import { type RouteConfig, route, index } from '@react-router/dev/routes';

export default [
  index('routes/_index.tsx'),
  route('/login', 'routes/login.tsx'),
  route('/auth/verify', 'routes/auth/verify.tsx'),
  route('/auth/callback', 'routes/auth/callback.tsx'),
  route('/auth/reset-password', 'routes/auth/reset-password.tsx'),
  route('/shows', 'routes/shows/shows.tsx'),
  route('/shows/producing', 'routes/shows/shows-producing.tsx'),
  route('/shows/performing', 'routes/shows/shows-performing.tsx'),
  route('/shows/:showId/manage', 'routes/shows/manage/manage-shows.tsx'),
  route('/profile', 'routes/profile.tsx'),
  route('/role-demo', 'routes/role-demo.tsx'),
  route('/admin/users', 'routes/admin/users.tsx'),
  route('/org/:orgId/settings', 'routes/org/org-settings.tsx'),
  route('/org/:orgId/members', 'routes/org/org-members.tsx'),
  route('/invite/:token', 'routes/invite/accept-invite.tsx'),
] satisfies RouteConfig;
