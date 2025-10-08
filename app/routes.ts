import { type RouteConfig, route, index } from '@react-router/dev/routes';

export default [
  index('routes/_index.tsx'),
  route('/login', 'routes/login.tsx'),
  route('/shows', 'routes/shows.tsx'),
  route('/shows/:showId/manage', 'routes/shows.$showId.manage.tsx'),
  route('/profile', 'routes/profile.tsx'),
  route('/schedule', 'routes/schedule.tsx'),
  route('/contacts', 'routes/contacts.tsx'),
] satisfies RouteConfig;
