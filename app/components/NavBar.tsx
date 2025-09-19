import { Container, Nav, Navbar } from 'react-bootstrap';
import { Link, useLocation } from 'react-router';

export function NavBar() {
  const location = useLocation();

  return (
    <Navbar bg="dark" variant="dark" expand="lg" className="mb-4">
      <Container>
        <Navbar.Brand as={Link} to="/shows">
          Showrunner
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="me-auto">
            <Nav.Link as={Link} to="/shows" active={location.pathname === '/shows'}>
              Shows
            </Nav.Link>
            <Nav.Link as={Link} to="/profile" active={location.pathname === '/profile'}>
              Profile
            </Nav.Link>
            <Nav.Link as={Link} to="/contacts" active={location.pathname === '/contacts'}>
              Contacts
            </Nav.Link>
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
