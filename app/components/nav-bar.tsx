import { Container, Nav, Navbar, Button, NavDropdown, Badge } from 'react-bootstrap';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../contexts/supabase-auth-context';
import { useRole, PERMISSIONS } from '../contexts/role-context';
import React from 'react';

export function NavBar() {
  const location = useLocation();
  const { user, isAuthenticated, signOut, isLoading } = useAuth();
  const { role, hasPermission, isAdmin, isModerator } = useRole();

  // Control collapse/expand to avoid Tailwind .collapse conflicts
  const [expanded, setExpanded] = React.useState<boolean>(false);

  const handleToggle = () => setExpanded(prev => !prev);
  const closeMenu = () => setExpanded(false);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const handleSignIn = () => {
    window.location.href = '/login';
  };

  const getUserDisplayName = () => {
    if (!user) return '';
    return user.email || 'User';
  };

  const getRoleVariant = () => {
    switch (role) {
      case 'admin': return 'danger';
      case 'moderator': return 'warning';
      case 'producer': return 'primary';
      case 'performer': return 'success';
      default: return 'secondary';
    }
  };

  const getRoleDisplayName = () => {
    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  return (
    <Navbar bg="dark" variant="dark" expand="lg" className="mb-4" expanded={expanded} onToggle={handleToggle}>
      <Container>
        <Navbar.Brand as={Link} to={isAuthenticated ? '/shows' : '/'} onClick={closeMenu}>
          Showrunner
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" data-testid="navbar-toggle" aria-label="Toggle navigation" />
        <Navbar.Collapse id="basic-navbar-nav">
          {isAuthenticated && (
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/shows" active={location.pathname === '/shows'} onClick={closeMenu}>
                Shows
              </Nav.Link>
              <Nav.Link as={Link} to="/schedule" active={location.pathname === '/schedule'} onClick={closeMenu}>
                Schedule
              </Nav.Link>
              <Nav.Link as={Link} to="/contacts" active={location.pathname === '/contacts'} onClick={closeMenu}>
                Contacts
              </Nav.Link>
              
              {/* Role-based navigation items */}
              {hasPermission(PERMISSIONS.PERFORMER_PROFILES_VIEW) && (
                <Nav.Link as={Link} to="/performers" active={location.pathname === '/performers'} onClick={closeMenu}>
                  Performers
                </Nav.Link>
              )}
              
              {hasPermission(PERMISSIONS.USER_MANAGEMENT) && (
                <Nav.Link as={Link} to="/admin/users" active={location.pathname === '/admin/users'} onClick={closeMenu}>
                  User Management
                </Nav.Link>
              )}
              
              <Nav.Link as={Link} to="/profile" active={location.pathname === '/profile'} onClick={closeMenu}>
                Profile
              </Nav.Link>
              
              {/* Temporary demo link */}
              <Nav.Link as={Link} to="/role-demo" active={location.pathname === '/role-demo'} onClick={closeMenu}>
                Role Demo
              </Nav.Link>
            </Nav>
          )}
          <Nav className="ms-auto">
            {isAuthenticated ? (
              <>
                {/* Role badge */}
                <Nav className="me-3 align-items-center">
                  <Badge bg={getRoleVariant()} className="me-2">
                    {getRoleDisplayName()}
                  </Badge>
                </Nav>
                
                <NavDropdown title={getUserDisplayName()} id="user-dropdown" onClick={closeMenu}>
                  <NavDropdown.Item as={Link} to="/profile" onClick={closeMenu}>
                    Profile Settings
                  </NavDropdown.Item>
                  
                  {/* Admin-only dropdown items */}
                  {(isAdmin || isModerator) && (
                    <>
                      <NavDropdown.Divider />
                      <NavDropdown.Header>Administration</NavDropdown.Header>
                      
                      {hasPermission(PERMISSIONS.USER_MANAGEMENT) && (
                        <NavDropdown.Item as={Link} to="/admin/users" onClick={closeMenu}>
                          User Management
                        </NavDropdown.Item>
                      )}
                      
                      {hasPermission(PERMISSIONS.SHOW_MANAGE_ALL) && (
                        <NavDropdown.Item as={Link} to="/admin/shows" onClick={closeMenu}>
                          All Shows Management
                        </NavDropdown.Item>
                      )}
                      
                      {hasPermission(PERMISSIONS.PERFORMER_PROFILES_MANAGE) && (
                        <NavDropdown.Item as={Link} to="/admin/performers" onClick={closeMenu}>
                          Performer Management
                        </NavDropdown.Item>
                      )}
                    </>
                  )}
                  
                  <NavDropdown.Divider />
                  <NavDropdown.Item onClick={async () => { await handleSignOut(); closeMenu(); }}>Sign Out</NavDropdown.Item>
                </NavDropdown>
              </>
            ) : (
              <Button variant="outline-light" onClick={handleSignIn} disabled={isLoading}>
                {isLoading ? 'Signing in...' : 'Sign In'}
              </Button>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
