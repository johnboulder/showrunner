import React from 'react';
import { useAuth } from '../contexts/SupabaseAuthContext';
import LoginPage from '../components/LoginPage';
import { Container, Spinner } from 'react-bootstrap';
import { Navigate } from 'react-router';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, isRecoverySession } = useAuth();

  if (isLoading) {
    return (
      <Container className="d-flex justify-content-center align-items-center min-vh-100">
        <div className="text-center">
          <Spinner animation="border" role="status" />
          <p className="mt-3">Loading...</p>
        </div>
      </Container>
    );
  }

  if (isRecoverySession) {
    // User has a recovery session but hasn't completed password reset yet
    return <Navigate to="/auth/reset-password?recovery=true" replace />;
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return <>{children}</>;
};
