import { Container, Nav, Navbar, Button, NavDropdown, Badge } from 'react-bootstrap';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../contexts/SupabaseAuthContext';
import { useRole, PERMISSIONS } from '../contexts/RoleContext';

export function NavBar() {
  const location = useLocation();
  const { user, isAuthenticated, signIn, signOut, isLoading } = useAuth();
  const { role, hasPermission, isAdmin, isModerator } = useRole();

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
    <Navbar bg="dark" variant="dark" expand="lg" className="mb-4">
      <Container>
        <Navbar.Brand as={Link} to={isAuthenticated ? '/shows' : '/'}>
          Showrunner
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        <Navbar.Collapse id="basic-navbar-nav">
          {isAuthenticated && (
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/shows" active={location.pathname === '/shows'}>
                Shows
              </Nav.Link>
              <Nav.Link as={Link} to="/schedule" active={location.pathname === '/schedule'}>
                Schedule
              </Nav.Link>
              <Nav.Link as={Link} to="/contacts" active={location.pathname === '/contacts'}>
                Contacts
              </Nav.Link>
              
              {/* Role-based navigation items */}
              {hasPermission(PERMISSIONS.PERFORMER_PROFILES_VIEW) && (
                <Nav.Link as={Link} to="/performers" active={location.pathname === '/performers'}>
                  Performers
                </Nav.Link>
              )}
              
              {hasPermission(PERMISSIONS.USER_MANAGEMENT) && (
                <Nav.Link as={Link} to="/admin/users" active={location.pathname === '/admin/users'}>
                  User Management
                </Nav.Link>
              )}
              
              <Nav.Link as={Link} to="/profile" active={location.pathname === '/profile'}>
                Profile
              </Nav.Link>
              
              {/* Temporary demo link */}
              <Nav.Link as={Link} to="/role-demo" active={location.pathname === '/role-demo'}>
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
                
                <NavDropdown title={getUserDisplayName()} id="user-dropdown">
                  <NavDropdown.Item as={Link} to="/profile">
                    Profile Settings
                  </NavDropdown.Item>
                  
                  {/* Admin-only dropdown items */}
                  {(isAdmin || isModerator) && (
                    <>
                      <NavDropdown.Divider />
                      <NavDropdown.Header>Administration</NavDropdown.Header>
                      
                      {hasPermission(PERMISSIONS.USER_MANAGEMENT) && (
                        <NavDropdown.Item as={Link} to="/admin/users">
                          User Management
                        </NavDropdown.Item>
                      )}
                      
                      {hasPermission(PERMISSIONS.SHOW_MANAGE_ALL) && (
                        <NavDropdown.Item as={Link} to="/admin/shows">
                          All Shows Management
                        </NavDropdown.Item>
                      )}
                      
                      {hasPermission(PERMISSIONS.PERFORMER_PROFILES_MANAGE) && (
                        <NavDropdown.Item as={Link} to="/admin/performers">
                          Performer Management
                        </NavDropdown.Item>
                      )}
                    </>
                  )}
                  
                  <NavDropdown.Divider />
                  <NavDropdown.Item onClick={handleSignOut}>Sign Out</NavDropdown.Item>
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
