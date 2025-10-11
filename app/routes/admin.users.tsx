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
  InputGroup 
} from 'react-bootstrap';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { useRole, PERMISSIONS, type Role } from '../contexts/RoleContext';
import { supabase } from '../config/supabase';

interface User {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at?: string;
  role?: Role;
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

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Fetch users from auth.users (admin only)
      const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();
      
      if (authError) {
        throw new Error(`Failed to fetch users: ${authError.message}`);
      }

      // For demo purposes, we'll simulate role data since we don't have the database connected
      const usersWithRoles: User[] = authUsers.users.map(user => ({
        id: user.id,
        email: user.email || 'No email',
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at,
        role: 'producer' as Role // Default role for demo
      }));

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
  };

  const filteredUsers = users.filter(user =>
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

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