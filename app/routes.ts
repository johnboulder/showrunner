import { type RouteConfig, route } from '@react-router/dev/routes';

export default [
  route('/shows', 'routes/shows.tsx'),
  route('/profile', 'routes/profile.tsx'),
  route('/schedule', 'routes/schedule.tsx'),
  route('/contacts', 'routes/contacts.tsx'),
] satisfies RouteConfig;
