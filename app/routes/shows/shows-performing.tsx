import React from 'react';
import { Container } from 'react-bootstrap';
import { ProtectedRoute } from '../../components/protected-route';

function ShowsPerforming() {
  return (
    <ProtectedRoute>
      <Container className="mt-4 text-center">
        <h1>Performing</h1>
        <p className="text-muted mt-3">Coming Soon</p>
        <p className="text-muted">
          This page will show upcoming gigs, confirmation requests, and your performance schedule.
        </p>
      </Container>
    </ProtectedRoute>
  );
}

export default ShowsPerforming;
