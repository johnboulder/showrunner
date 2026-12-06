import React from 'react';
import { Navigate } from 'react-router';
import { ProtectedRoute } from '../../components/protected-route';
import { useRole } from '../../contexts/role-context';
import { getShowsNavTarget } from '../../utils/shows-nav';

export const meta = () => {
  return [{ title: 'Shows - Showrunner' }, { name: 'description', content: 'Manage your shows' }];
};

function Shows() {
  const { isProducer, isPerformer } = useRole();
  return (
    <ProtectedRoute>
      <Navigate to={getShowsNavTarget(isProducer, isPerformer)} replace />
    </ProtectedRoute>
  );
}

export default Shows;
