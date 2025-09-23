import type { Route } from './+types/profile';
import type { AppPage } from './route';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { useAuth } from '../contexts/AuthContext';
import { configurationService, type Configuration } from '../services/configurationService';
import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Form, Alert, Spinner } from 'react-bootstrap';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Profile - Showrunner' }, { name: 'description', content: 'User profile page' }];
}

function Profile() {
  const { user, getUserId } = useAuth();
  const [configurations, setConfigurations] = useState<Configuration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newConfigName, setNewConfigName] = useState('');
  const [newConfigData, setNewConfigData] = useState('');

  useEffect(() => {
    loadConfigurations();
  }, []);

  const loadConfigurations = async () => {
    try {
      const userId = getUserId();
      if (!userId) throw new Error('User not authenticated');

      const configs = await configurationService.getUserConfigurations(userId);
      setConfigurations(configs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load configurations');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateConfiguration = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const userId = getUserId();
      if (!userId) throw new Error('User not authenticated');

      const configData = JSON.parse(newConfigData || '{}');
      await configurationService.createConfiguration(userId, {
        configId: `config-${Date.now()}`,
        configType: 'user-setting',
        name: newConfigName,
        data: configData,
      });

      setNewConfigName('');
      setNewConfigData('');
      setError(null);
      await loadConfigurations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create configuration');
    }
  };

  const handleDeleteConfiguration = async (configId: string) => {
    try {
      const userId = getUserId();
      if (!userId) throw new Error('User not authenticated');

      await configurationService.deleteConfiguration(userId, configId);
      await loadConfigurations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete configuration');
    }
  };

  const getUserInfo = () => {
    if (!user) return {};
    // In Amplify v6, user attributes need to be fetched separately
    // For now, we'll just show the basic user info we have
    return {
      email: user.username, // username is typically the email in Cognito
      username: user.username,
      userId: user.userId,
    };
  };

  const userInfo = getUserInfo();

  return (
    <ProtectedRoute>
      <Container className="mt-4">
        <Row>
          <Col md={8} className="mx-auto">
            <h1>Profile</h1>

            {/* User Information */}
            <Card className="mb-4">
              <Card.Header>
                <h5>User Information</h5>
              </Card.Header>
              <Card.Body>
                <p>
                  <strong>Email:</strong> {userInfo.email || 'N/A'}
                </p>
                <p>
                  <strong>Name:</strong> {userInfo.given_name || 'N/A'} {userInfo.family_name || ''}
                </p>
                <p>
                  <strong>User ID:</strong> {getUserId() || 'N/A'}
                </p>
              </Card.Body>
            </Card>

            {/* Configurations */}
            <Card className="mb-4">
              <Card.Header>
                <h5>Your Configurations</h5>
              </Card.Header>
              <Card.Body>
                {error && <Alert variant="danger">{error}</Alert>}

                {loading ? (
                  <div className="text-center">
                    <Spinner animation="border" />
                  </div>
                ) : (
                  <>
                    {configurations.length === 0 ? (
                      <p>No configurations found. Create your first one below!</p>
                    ) : (
                      <div className="mb-3">
                        {configurations.map((config) => (
                          <Card key={config.configId} className="mb-2">
                            <Card.Body>
                              <Row>
                                <Col>
                                  <h6>{config.name}</h6>
                                  <small className="text-muted">
                                    Type: {config.configType} | Created:{' '}
                                    {new Date(config.createdAt).toLocaleDateString()}
                                  </small>
                                  <pre className="mt-2 bg-light p-2 rounded">
                                    {JSON.stringify(config.data, null, 2)}
                                  </pre>
                                </Col>
                                <Col xs="auto">
                                  <Button
                                    variant="outline-danger"
                                    size="sm"
                                    onClick={() => handleDeleteConfiguration(config.configId)}
                                  >
                                    Delete
                                  </Button>
                                </Col>
                              </Row>
                            </Card.Body>
                          </Card>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {/* Create New Configuration */}
                <Card className="mt-3">
                  <Card.Header>
                    <h6>Create New Configuration</h6>
                  </Card.Header>
                  <Card.Body>
                    <Form onSubmit={handleCreateConfiguration}>
                      <Form.Group className="mb-3">
                        <Form.Label>Configuration Name</Form.Label>
                        <Form.Control
                          type="text"
                          value={newConfigName}
                          onChange={(e) => setNewConfigName(e.target.value)}
                          placeholder="Enter configuration name"
                          required
                        />
                      </Form.Group>
                      <Form.Group className="mb-3">
                        <Form.Label>Configuration Data (JSON)</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          value={newConfigData}
                          onChange={(e) => setNewConfigData(e.target.value)}
                          placeholder='{"key": "value"}'
                        />
                        <Form.Text className="text-muted">
                          Enter JSON data or leave empty for an empty object
                        </Form.Text>
                      </Form.Group>
                      <Button type="submit" variant="primary">
                        Create Configuration
                      </Button>
                    </Form>
                  </Card.Body>
                </Card>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </ProtectedRoute>
  );
}

export const profilePage: AppPage = {
  path: '/profile',
  name: 'Profile',
  pageRoot: <Profile />,
  description: 'User profile page',
  showInNav: true,
};

export default Profile;
