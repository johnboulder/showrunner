import React, { useState, useEffect } from 'react';
import { 
  Container, 
  Row, 
  Col, 
  Card, 
  Table, 
  Badge, 
  Button, 
  Modal, 
  Form, 
  Alert, 
  Spinner,
  InputGroup,
  Nav,
  Tab
} from 'react-bootstrap';
import { ProtectedRoute } from '../../components/protected-route';
import { useRole, PERMISSIONS, type Role } from '../../contexts/role-context';
import { supabase } from '../../config/supabase';
import { roleService, type UserWithRole, type RoleAuditEntry } from '../../services/role-service';

interface User {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at?: string;
  role?: Role;
}

interface AuditEntry extends RoleAuditEntry {
  changedByEmail?: string;
}

const AdminUserManagement: React.FC = () => {
  const { assignRole, isAdmin, hasPermission } = useRole();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [newRole, setNewRole] = useState<Role>('producer');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('users');
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all');

  const roles: Role[] = ['admin', 'moderator', 'producer', 'performer'];

  const getRoleColor = (role: Role): string => {
    const colors = {
      admin: 'danger',
      moderator: 'warning',
      producer: 'primary',
      performer: 'success'
    };
    return colors[role] || 'secondary';
  };

  const fetchAuditEntries = async (userId: string) => {
    setLoadingAudit(true);
    try {
      const response = await roleService.getRoleHistory(userId);
      if (response.error) {
        console.error('Failed to fetch audit entries:', response.error);
        setAuditEntries([]);
      } else {
        // Convert to our AuditEntry format
        const entries: AuditEntry[] = response.data.map(entry => ({
          id: entry.id,
          userId: entry.userId,
          oldRole: entry.oldRole,
          newRole: entry.newRole,
          changedBy: entry.changedBy,
          changedAt: entry.changedAt,
          reason: entry.reason,
          ipAddress: entry.ipAddress
        }));
        setAuditEntries(entries);
      }
    } catch (error) {
      console.error('Error fetching audit entries:', error);
      setAuditEntries([]);
    } finally {
      setLoadingAudit(false);
    }
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Try to fetch users with roles from our role service
      try {
        const response = await roleService.getUsersByRole();
        if (response.error) {
          throw new Error(response.error.message || 'Failed to fetch users');
        }
        
        const formattedUsers: User[] = response.data.map(user => ({
          id: user.id,
          email: user.email,
          created_at: user.createdAt.toISOString(),
          last_sign_in_at: undefined, // Not available from getUsersByRole
          role: user.role
        }));
        setUsers(formattedUsers);
        return;
      } catch (roleServiceError) {
        console.log('Role service unavailable, falling back to auth users:', roleServiceError);
      }
      
      // Fallback: Fetch users from auth.users (admin only)
      const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();
      
      if (authError) {
        throw new Error(`Failed to fetch users: ${authError.message}`);
      }

      // Get roles for each user individually
      const usersWithRoles: User[] = await Promise.all(
        authUsers.users.map(async (user) => {
          let userRole: Role = 'producer'; // Default
          try {
            userRole = await roleService.getUserRole(user.id);
          } catch (err) {
            console.log(`Could not get role for user ${user.id}, using default`);
          }
          
          return {
            id: user.id,
            email: user.email || 'No email',
            created_at: user.created_at,
            last_sign_in_at: user.last_sign_in_at,
            role: userRole
          };
        })
      );

      setUsers(usersWithRoles);
    } catch (err) {
      console.error('Error fetching users:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch users');
      
      // For demo purposes, show sample data if real data fails
      setUsers([
        {
          id: '1',
          email: 'admin@example.com',
          created_at: new Date().toISOString(),
          role: 'admin'
        },
        {
          id: '2', 
          email: 'moderator@example.com',
          created_at: new Date().toISOString(),
          role: 'moderator'
        },
        {
          id: '3',
          email: 'producer@example.com', 
          created_at: new Date().toISOString(),
          role: 'producer'
        },
        {
          id: '4',
          email: 'performer@example.com',
          created_at: new Date().toISOString(), 
          role: 'performer'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async () => {
    if (!selectedUser) return;

    try {
      setError('');
      setSuccess('');

      const result = await assignRole(selectedUser.id, newRole, notes);
      
      if (result.success) {
        setSuccess(`Successfully assigned ${newRole} role to ${selectedUser.email}`);
        
        // Update local state
        setUsers(prev => prev.map(user => 
          user.id === selectedUser.id 
            ? { ...user, role: newRole }
            : user
        ));
        
        setShowModal(false);
        setSelectedUser(null);
        setNotes('');
      } else {
        setError(result.error || 'Failed to assign role');
      }
    } catch (err) {
      console.error('Role assignment error:', err);
      setError('An unexpected error occurred');
    }
  };

  const openRoleModal = (user: User) => {
    setSelectedUser(user);
    setNewRole(user.role || 'producer');
    setNotes('');
    setError('');
    setSuccess('');
    setShowModal(true);
    
    // Load audit entries for this user
    fetchAuditEntries(user.id);
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const content = (
    <Container className="mt-4">
      <Row>
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h4 className="mb-0">User Management</h4>
              <Button variant="outline-primary" size="sm" onClick={fetchUsers}>
                Refresh
              </Button>
            </Card.Header>
            <Card.Body>
              {error && (
                <Alert variant="danger" dismissible onClose={() => setError('')}>
                  {error}
                </Alert>
              )}
              
              {success && (
                <Alert variant="success" dismissible onClose={() => setSuccess('')}>
                  {success}
                </Alert>
              )}

              <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'users')}>
                <Nav variant="tabs" className="mb-3">
                  <Nav.Item>
                    <Nav.Link eventKey="users">Users ({filteredUsers.length})</Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="audit">Audit Trail</Nav.Link>
                  </Nav.Item>
                </Nav>

                <Tab.Content>
                  <Tab.Pane eventKey="users">
                    <Row className="mb-3">
                      <Col md={6}>
                        <InputGroup>
                          <InputGroup.Text>🔍</InputGroup.Text>
                          <Form.Control
                            type="text"
                            placeholder="Search users by email or ID..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </InputGroup>
                      </Col>
                      <Col md={3}>
                        <Form.Select
                          value={roleFilter}
                          onChange={(e) => setRoleFilter(e.target.value as Role | 'all')}
                        >
                          <option value="all">All Roles</option>
                          {roles.map(role => (
                            <option key={role} value={role}>
                              {role.charAt(0).toUpperCase() + role.slice(1)}
                            </option>
                          ))}
                        </Form.Select>
                      </Col>
                    </Row>

              {loading ? (
                <div className="text-center py-4">
                  <Spinner animation="border" />
                  <p className="mt-2">Loading users...</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <Table striped hover>
                    <thead>
                      <tr>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Created</th>
                        <th>Last Sign In</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map(user => (
                        <tr key={user.id}>
                          <td>
                            {user.email}
                            <br />
                            <small className="text-muted">{user.id}</small>
                          </td>
                          <td>
                            <Badge bg={getRoleColor(user.role || 'producer')}>
                              {(user.role || 'producer').toUpperCase()}
                            </Badge>
                          </td>
                          <td>
                            {new Date(user.created_at).toLocaleDateString()}
                          </td>
                          <td>
                            {user.last_sign_in_at 
                              ? new Date(user.last_sign_in_at).toLocaleDateString()
                              : 'Never'
                            }
                          </td>
                          <td>
                            <Button
                              size="sm"
                              variant="outline-primary"
                              onClick={() => openRoleModal(user)}
                            >
                              Change Role
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-center py-4">
                            {searchTerm ? 'No users found matching search criteria' : 'No users found'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
                  </Tab.Pane>

                  <Tab.Pane eventKey="audit">
                    <Row className="mb-3">
                      <Col>
                        <h5>Role Change Audit Trail</h5>
                        <p className="text-muted">Click on a user in the Users tab to view their role change history</p>
                      </Col>
                    </Row>
                    
                    {loadingAudit ? (
                      <div className="text-center py-4">
                        <Spinner animation="border" />
                        <p className="mt-2">Loading audit entries...</p>
                      </div>
                    ) : auditEntries.length > 0 ? (
                      <div className="table-responsive">
                        <Table striped hover size="sm">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>User</th>
                              <th>Old Role</th>
                              <th>New Role</th>
                              <th>Changed By</th>
                              <th>Reason</th>
                            </tr>
                          </thead>
                          <tbody>
                            {auditEntries.map(entry => (
                              <tr key={entry.id}>
                                <td>{new Date(entry.changedAt).toLocaleString()}</td>
                                <td>{entry.userId}</td>
                                <td>
                                  {entry.oldRole ? (
                                    <Badge bg={getRoleColor(entry.oldRole)}>
                                      {entry.oldRole.toUpperCase()}
                                    </Badge>
                                  ) : (
                                    <span className="text-muted">-</span>
                                  )}
                                </td>
                                <td>
                                  <Badge bg={getRoleColor(entry.newRole)}>
                                    {entry.newRole.toUpperCase()}
                                  </Badge>
                                </td>
                                <td>{entry.changedBy}</td>
                                <td>{entry.reason || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <p className="text-muted">No audit entries to display</p>
                      </div>
                    )}
                  </Tab.Pane>
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Role Assignment Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Change User Role</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedUser && (
            <>
              <p><strong>User:</strong> {selectedUser.email}</p>
              <p><strong>Current Role:</strong> {' '}
                <Badge bg={getRoleColor(selectedUser.role || 'producer')}>
                  {(selectedUser.role || 'producer').toUpperCase()}
                </Badge>
              </p>
              
              <Form.Group className="mb-3">
                <Form.Label>New Role</Form.Label>
                <Form.Select 
                  value={newRole} 
                  onChange={(e) => setNewRole(e.target.value as Role)}
                >
                  {roles.map(role => (
                    <option key={role} value={role}>
                      {role.charAt(0).toUpperCase() + role.slice(1)}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Notes (Optional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Reason for role change..."
                />
              </Form.Group>

              <Alert variant="info">
                <small>
                  <strong>Role Permissions:</strong><br />
                  <strong>Admin:</strong> Full system access, user management<br />
                  <strong>Moderator:</strong> Show management, performer profiles<br />
                  <strong>Producer:</strong> Create/manage own shows, view performers<br />
                  <strong>Performer:</strong> Manage profile, calendar access
                </small>
              </Alert>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          <Button 
            variant="primary" 
            onClick={handleRoleChange}
            disabled={!selectedUser || newRole === selectedUser.role}
          >
            Assign Role
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );

  return (
    <ProtectedRoute 
      requiredPermission={PERMISSIONS.USER_MANAGEMENT}
      accessDeniedMessage="Only administrators can access user management."
    >
      {content}
    </ProtectedRoute>
  );
};

export default AdminUserManagement;