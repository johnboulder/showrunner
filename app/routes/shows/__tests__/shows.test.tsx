// Shows Landing Page Tests - T031
// Tests for shows landing page: two cards rendered, links to /shows/producing and /shows/performing

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

jest.mock('../../../contexts/supabase-auth-context', () => ({
  useAuth: () => ({ user: { id: 'user-1' }, isAuthenticated: true, isLoading: false }),
}));

jest.mock('../../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import Shows from '../shows';

const renderWithRouter = () =>
  render(
    <MemoryRouter>
      <Shows />
    </MemoryRouter>
  );

describe('Shows Landing Page', () => {
  it('should render the Producing card', () => {
    renderWithRouter();
    expect(screen.getByText('Producing', { selector: '.card-title' })).toBeInTheDocument();
  });

  it('should render the Performing card', () => {
    renderWithRouter();
    expect(screen.getByText('Performing', { selector: '.card-title' })).toBeInTheDocument();
  });

  it('should have a link to /shows/producing', () => {
    renderWithRouter();
    const producingLink = screen.getByRole('link', { name: /producing/i });
    expect(producingLink).toHaveAttribute('href', '/shows/producing');
  });

  it('should have a link to /shows/performing', () => {
    renderWithRouter();
    const performingLink = screen.getByRole('link', { name: /performing/i });
    expect(performingLink).toHaveAttribute('href', '/shows/performing');
  });
});
