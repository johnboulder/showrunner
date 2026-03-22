import React from 'react';
import { Link } from 'react-router';
import { Container, Row, Col, Card } from 'react-bootstrap';
import { ProtectedRoute } from '../../components/protected-route';

export const meta = () => {
  return [{ title: 'Shows - Showrunner' }, { name: 'description', content: 'Manage your shows' }];
};

function Shows() {
  return (
    <ProtectedRoute>
      <Container className="mt-4">
        <h1 className="mb-4">Shows</h1>
        <Row>
          <Col md={6} className="mb-4">
            <Card className="h-100">
              <Card.Body className="d-flex flex-column">
                <Card.Title>Producing</Card.Title>
                <Card.Text className="text-muted flex-grow-1">
                  Manage shows you produce — create, schedule, and coordinate performers.
                </Card.Text>
                <Link to="/shows/producing" className="btn btn-primary mt-auto">
                  Producing
                </Link>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6} className="mb-4">
            <Card className="h-100">
              <Card.Body className="d-flex flex-column">
                <Card.Title>Performing</Card.Title>
                <Card.Text className="text-muted flex-grow-1">
                  View shows you&apos;re performing in — upcoming gigs, confirmations, and schedules.
                </Card.Text>
                <Link to="/shows/performing" className="btn btn-success mt-auto">
                  Performing
                </Link>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </ProtectedRoute>
  );
}

export default Shows;
