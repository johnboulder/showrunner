import React from 'react';
import { useAuth } from '../contexts/supabase-auth-context';
import { useRole, type Role, type Permission } from '../contexts/role-context';
import LoginPage from '../components/login-page';
import { Container, Spinner, Alert } from 'react-bootstrap';
import { Navigate } from 'react-router';

interface ProtectedRouteProps {
  children: React.ReactNode;
  // Role-based access control (optional)
  requiredRole?: Role;
  requiredRoleOrHigher?: Role;
  requiredPermission?: Permission;
  // Custom access check function
  customAccessCheck?: () => boolean | Promise<boolean>;
  // What to show when access is denied
  accessDeniedMessage?: string;
  redirectOnDenied?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children,
  requiredRole,
  requiredRoleOrHigher,
  requiredPermission,
  customAccessCheck,
  accessDeniedMessage = "You don't have permission to access this page.",
  redirectOnDenied
}) => {
  const { isAuthenticated, isLoading, isRecoverySession } = useAuth();
  const { 
    role, 
    isLoading: roleLoading, 
    hasRole, 
    hasRoleOrHigher, 
    hasPermission 
  } = useRole();

  // Show loading spinner while auth or role is loading
  if (isLoading || roleLoading) {
    return (
      <Container className="d-flex justify-content-center align-items-center min-vh-100">
        <div className="text-center">
          <Spinner animation="border" role="status" />
          <p className="mt-3">Loading...</p>
        </div>
      </Container>
    );
  }

  // Handle recovery sessions (existing functionality)
  if (isRecoverySession) {
    return <Navigate to="/auth/reset-password?recovery=true" replace />;
  }

  // Require authentication (existing functionality)
  if (!isAuthenticated) {
    return <LoginPage />;
  }

  // Check role-based access (new functionality)
  let hasAccess = true;
  
  if (requiredRole && !hasRole(requiredRole)) {
    hasAccess = false;
  }
  
  if (requiredRoleOrHigher && !hasRoleOrHigher(requiredRoleOrHigher)) {
    hasAccess = false;
  }
  
  if (requiredPermission && !hasPermission(requiredPermission)) {
    hasAccess = false;
  }
  
  if (customAccessCheck && !customAccessCheck()) {
    hasAccess = false;
  }

  // Handle access denied
  if (!hasAccess) {
    if (redirectOnDenied) {
      return <Navigate to={redirectOnDenied} replace />;
    }
    
    return (
      <Container className="mt-4">
        <Alert variant="danger">
          <Alert.Heading>Access Denied</Alert.Heading>
          <p>{accessDeniedMessage}</p>
          <p className="mb-0">
            <strong>Your current role:</strong> {role}
            {requiredRole && <><br /><strong>Required role:</strong> {requiredRole}</>}
            {requiredRoleOrHigher && <><br /><strong>Required role or higher:</strong> {requiredRoleOrHigher}</>}
          </p>
        </Alert>
      </Container>
    );
  }

  // All checks passed, render children
  return <>{children}</>;
};
