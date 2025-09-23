import { Container, Nav, Navbar, Button, NavDropdown } from 'react-bootstrap';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../contexts/AuthContext';

export function NavBar() {
  const location = useLocation();
  const { user, isAuthenticated, signIn, signOut, isLoading } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const handleSignIn = async () => {
    try {
      await signIn();
    } catch (error) {
      console.error('Sign in failed:', error);
    }
  };

  const getUserDisplayName = () => {
    if (!user) return '';
    try {
      // In Amplify v6, user attributes need to be fetched separately
      return user.username || 'User';
    } catch {
      return user?.username || 'User';
    }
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
              <Nav.Link as={Link} to="/profile" active={location.pathname === '/profile'}>
                Profile
              </Nav.Link>
            </Nav>
          )}
          <Nav className="ms-auto">
            {isAuthenticated ? (
              <NavDropdown title={getUserDisplayName()} id="user-dropdown">
                <NavDropdown.Item as={Link} to="/profile">
                  Profile Settings
                </NavDropdown.Item>
                <NavDropdown.Divider />
                <NavDropdown.Item onClick={handleSignOut}>Sign Out</NavDropdown.Item>
              </NavDropdown>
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
