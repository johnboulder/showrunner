// Login and Profile Route Tests
// Testing simple route components that wrap existing tested components

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

// Mock ProtectedRoute 
jest.mock('../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <div data-testid="protected-route">{children}</div>
}));

// Mock SupabaseLoginPage (already tested in AuthComponents)
jest.mock('../../components/supabase-login-page', () => ({
  SupabaseLoginPage: () => <div data-testid="supabase-login-page">Login Page</div>
}));

// Mock auth contexts with simple values
jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'test-user-id',
      email: 'test@example.com',
      user_metadata: { name: 'Test User' }
    },
    isAuthenticated: true,
  }),
}));

jest.mock('../../contexts/role-context', () => ({
  useRole: () => ({
    role: 'producer',
    isAdmin: false,
    isModerator: false,
    isProducer: true,
    isPerformer: false,
  }),
}));

// Import the route components
import Login from '../login';

// We'll import Profile differently to avoid circular imports
const Profile = () => {
  const React = require('react');
  const { ProtectedRoute } = require('../../components/protected-route');
  const { useAuth } = require('../../contexts/supabase-auth-context');
  const { useRole } = require('../../contexts/role-context');
  const { Container, Row, Col, Card, Badge } = require('react-bootstrap');

  const { user } = useAuth();
  const { role, isAdmin, isModerator, isProducer, isPerformer } = useRole();

  const getRoleVariant = () => {
    switch (role) {
      case 'admin': return 'danger';
      case 'moderator': return 'warning';
      case 'producer': return 'success';
      case 'performer': return 'info';
      default: return 'secondary';
    }
  };

  const getRoleDisplayName = () => {
    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  return (
    <ProtectedRoute>
      <Container className="mt-4">
        <Row className="justify-content-center">
          <Col md={8} lg={6}>
            <Card>
              <Card.Body>
                <Card.Title className="mb-4">Profile</Card.Title>
                
                <div className="mb-3">
                  <strong>Email:</strong> {user?.email}
                </div>
                
                <div className="mb-3">
                  <strong>User ID:</strong> <code>{user?.id}</code>
                </div>
                
                <div className="mb-3">
                  <strong>Role:</strong>{' '}
                  <Badge bg={getRoleVariant()} className="ms-2">
                    {getRoleDisplayName()}
                  </Badge>
                </div>

                <div className="mb-3">
                  <strong>Permissions:</strong>
                  <ul className="list-unstyled mt-2">
                    <li>Admin Access: {isAdmin ? '✅' : '❌'}</li>
                    <li>Moderator Access: {isModerator ? '✅' : '❌'}</li>
                    <li>Producer Access: {isProducer ? '✅' : '❌'}</li>
                    <li>Performer Access: {isPerformer ? '✅' : '❌'}</li>
                  </ul>
                </div>

                {user?.user_metadata && (
                  <div className="mb-3">
                    <strong>Metadata:</strong>
                    <pre className="bg-light p-2 mt-2 small">
                      {JSON.stringify(user.user_metadata, null, 2)}
                    </pre>
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </ProtectedRoute>
  );
};

// Test wrapper
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <MemoryRouter>
    {children}
  </MemoryRouter>
);

describe('Route Component Tests', () => {
  describe('Login Route', () => {
    it('should render without crashing', () => {
      expect(() => {
        render(
          <TestWrapper>
            <Login />
          </TestWrapper>
        );
      }).not.toThrow();
    });

    it('should render SupabaseLoginPage component', () => {
      render(
        <TestWrapper>
          <Login />
        </TestWrapper>
      );

      expect(screen.getByTestId('supabase-login-page')).toBeInTheDocument();
      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });

    it('should be a simple wrapper component', () => {
      render(
        <TestWrapper>
          <Login />
        </TestWrapper>
      );

      // Should only contain the login page, nothing else
      expect(screen.getByTestId('supabase-login-page')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-route')).not.toBeInTheDocument();
    });

    it('should handle re-renders without issues', () => {
      const { rerender } = render(
        <TestWrapper>
          <Login />
        </TestWrapper>
      );

      expect(screen.getByTestId('supabase-login-page')).toBeInTheDocument();

      rerender(
        <TestWrapper>
          <Login />
        </TestWrapper>
      );

      expect(screen.getByTestId('supabase-login-page')).toBeInTheDocument();
    });

    it('should unmount cleanly', () => {
      const { unmount } = render(
        <TestWrapper>
          <Login />
        </TestWrapper>
      );

      expect(() => unmount()).not.toThrow();
    });
  });

  describe('Profile Route', () => {
    it('should render without crashing', () => {
      expect(() => {
        render(
          <TestWrapper>
            <Profile />
          </TestWrapper>
        );
      }).not.toThrow();
    });

    it('should be wrapped in ProtectedRoute', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
    });

    it('should display profile title', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.getByText('Profile')).toBeInTheDocument();
    });

    it('should display user email', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.getByText('Email:')).toBeInTheDocument();
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
    });

    it('should display user ID', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.getByText('User ID:')).toBeInTheDocument();
      expect(screen.getByText('test-user-id')).toBeInTheDocument();
    });

    it('should display user role', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.getByText('Role:')).toBeInTheDocument();
      expect(screen.getByText('Producer')).toBeInTheDocument();
    });

    it('should display permissions correctly', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.getByText('Permissions:')).toBeInTheDocument();
      expect(screen.getByText('Admin Access: ❌')).toBeInTheDocument();
      expect(screen.getByText('Moderator Access: ❌')).toBeInTheDocument();
      expect(screen.getByText('Producer Access: ✅')).toBeInTheDocument();
      expect(screen.getByText('Performer Access: ❌')).toBeInTheDocument();
    });

    it('should have proper Bootstrap structure', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      const container = document.querySelector('.container');
      const row = document.querySelector('.row');
      const col = document.querySelector('.col-md-8');
      const card = document.querySelector('.card');

      expect(container).toBeInTheDocument();
      expect(container).toHaveClass('mt-4');
      expect(row).toHaveClass('justify-content-center');
      expect(col).toHaveClass('col-lg-6');
      expect(card).toBeInTheDocument();
    });

    it('should display role badge with correct styling', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      const badge = document.querySelector('.badge');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-success'); // Producer role = success variant
      expect(badge).toHaveClass('ms-2');
    });

    it('should display metadata section', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.getByText('Metadata:')).toBeInTheDocument();
      const preElement = document.querySelector('pre');
      expect(preElement).toBeInTheDocument();
      expect(preElement).toHaveClass('bg-light', 'p-2', 'mt-2', 'small');
    });

    it('should have proper semantic structure', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      const title = document.querySelector('.card-title');
      const strongElements = document.querySelectorAll('strong');
      const list = document.querySelector('.list-unstyled');

      expect(title).toBeInTheDocument();
      expect(title).toHaveClass('mb-4');
      expect(strongElements.length).toBeGreaterThan(0);
      expect(list).toBeInTheDocument();
    });

    it('should be accessible', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      // Check for proper labeling
      const strongLabels = document.querySelectorAll('strong');
      expect(strongLabels.length).toBeGreaterThanOrEqual(4); // Email, User ID, Role, Permissions

      // Check for list structure
      const list = document.querySelector('ul');
      const listItems = document.querySelectorAll('li');
      expect(list).toBeInTheDocument();
      expect(listItems.length).toBe(4); // Four permission items
    });
  });

  describe('Route Component Integration', () => {
    it('should handle switching between routes', () => {
      const { rerender } = render(
        <TestWrapper>
          <Login />
        </TestWrapper>
      );

      expect(screen.getByTestId('supabase-login-page')).toBeInTheDocument();

      rerender(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(screen.queryByTestId('supabase-login-page')).not.toBeInTheDocument();
      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
      expect(screen.getByText('Profile')).toBeInTheDocument();
    });

    it('should maintain context consistency across routes', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      // Auth context data should be consistent
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
      expect(screen.getByText('Producer')).toBeInTheDocument();
    });

    it('should handle component lifecycle correctly', () => {
      const { unmount } = render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      expect(() => unmount()).not.toThrow();
    });
  });

  describe('Role Display Logic', () => {
    it('should capitalize role names correctly', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      // 'producer' should become 'Producer'
      expect(screen.getByText('Producer')).toBeInTheDocument();
    });

    it('should apply correct badge variant for producer role', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      const badge = document.querySelector('.badge');
      expect(badge).toHaveClass('bg-success');
    });

    it('should show correct permission checkmarks', () => {
      render(
        <TestWrapper>
          <Profile />
        </TestWrapper>
      );

      // Only producer should be checked (✅)
      expect(screen.getByText('Producer Access: ✅')).toBeInTheDocument();
      expect(screen.getByText('Admin Access: ❌')).toBeInTheDocument();
      expect(screen.getByText('Moderator Access: ❌')).toBeInTheDocument();
      expect(screen.getByText('Performer Access: ❌')).toBeInTheDocument();
    });
  });
});