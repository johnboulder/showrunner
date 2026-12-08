import { Container, Nav, Navbar, Button, NavDropdown, Badge } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../contexts/supabase-auth-context';
import { useRole, PERMISSIONS } from '../contexts/role-context';
import { useOrg } from '../contexts/org-context';
import { getShowsNavTarget } from '../utils/shows-nav';
import { OrgSwitcher } from './org-switcher';
import React from 'react';

export function NavBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, signOut, isLoading } = useAuth();
  const { role, hasPermission, isAdmin, isProducer, isPerformer, orgMemberships } = useRole();
  const { activeOrg } = useOrg();

  const isActiveOrgAdmin =
    isAdmin ||
    (!!activeOrg && orgMemberships.some((m) => m.orgId === activeOrg.id && m.role === 'producer-admin'));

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
    navigate('/login');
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
        <Navbar.Brand
          as={Link}
          to={isAuthenticated ? getShowsNavTarget(isProducer, isPerformer) : '/'}
          onClick={closeMenu}
        >
          Showrunner
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" data-testid="navbar-toggle" aria-label="Toggle navigation" />
        <Navbar.Collapse id="basic-navbar-nav">
          {isAuthenticated && (
            <Nav className="me-auto">
              {isProducer && isPerformer ? (
                <NavDropdown title="Shows" id="shows-nav-dropdown" active={location.pathname.startsWith('/shows')}>
                  <NavDropdown.Item as={Link} to="/shows/producing" onClick={closeMenu}>Producing</NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/shows/performing" onClick={closeMenu}>Performing</NavDropdown.Item>
                </NavDropdown>
              ) : (
                <Nav.Link as={Link} to={getShowsNavTarget(isProducer, isPerformer)} active={location.pathname.startsWith('/shows')} onClick={closeMenu} className="text-nowrap">
                  Shows
                </Nav.Link>
              )}
              
              {/* Role-based navigation items */}
              {hasPermission(PERMISSIONS.USER_MANAGEMENT) && (
                <Nav.Link as={Link} to="/admin/users" active={location.pathname === '/admin/users'} onClick={closeMenu} className="text-nowrap">
                  User Management
                </Nav.Link>
              )}
              
              <Nav.Link as={Link} to="/profile" active={location.pathname === '/profile'} onClick={closeMenu} className="text-nowrap">
                Profile
              </Nav.Link>
              
              {/* Temporary demo link */}
              <Nav.Link as={Link} to="/role-demo" active={location.pathname === '/role-demo'} onClick={closeMenu} className="text-nowrap">
                Role Demo
              </Nav.Link>
            </Nav>
          )}
          <Nav className="ms-auto">
            {isAuthenticated ? (
              <>
                {/* Org switcher */}
                <Nav className="me-3 align-items-center">
                  <OrgSwitcher />
                </Nav>
                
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
                  {hasPermission(PERMISSIONS.USER_MANAGEMENT) && (
                    <>
                      <NavDropdown.Divider />
                      <NavDropdown.Header>Administration</NavDropdown.Header>
                      <NavDropdown.Item as={Link} to="/admin/users" onClick={closeMenu}>
                        User Management
                      </NavDropdown.Item>
                    </>
                  )}

                  {activeOrg && (
                    <>
                      <NavDropdown.Divider />
                      <NavDropdown.Header>Organization</NavDropdown.Header>
                      <NavDropdown.Item as={Link} to={`/org/${activeOrg.id}/members`} onClick={closeMenu}>
                        Organization Members
                      </NavDropdown.Item>
                      {isActiveOrgAdmin && (
                        <NavDropdown.Item as={Link} to={`/org/${activeOrg.id}/settings`} onClick={closeMenu}>
                          Organization Settings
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
