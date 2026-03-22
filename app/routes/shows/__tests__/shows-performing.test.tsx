// Shows Performing Page Tests - T033
// Tests for shows-performing placeholder page: heading, "Coming Soon" message

import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('../../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import ShowsPerforming from '../shows-performing';

describe('Shows Performing Page', () => {
  it('should render the performing heading', () => {
    render(<ShowsPerforming />);
    expect(screen.getByText(/performing/i)).toBeInTheDocument();
  });

  it('should display Coming Soon message', () => {
    render(<ShowsPerforming />);
    expect(screen.getByText(/coming soon/i)).toBeInTheDocument();
  });
});
