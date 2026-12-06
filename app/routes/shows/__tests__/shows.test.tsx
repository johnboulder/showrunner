import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';

jest.mock('../../../contexts/supabase-auth-context', () => ({
  useAuth: () => ({ user: { id: 'user-1' }, isAuthenticated: true, isLoading: false }),
}));

jest.mock('../../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

let mockRoleState = { isProducer: true, isPerformer: false };

jest.mock('../../../contexts/role-context', () => ({
  useRole: () => mockRoleState,
}));

import Shows from '../shows';

const renderShows = () =>
  render(
    <MemoryRouter initialEntries={['/shows']}>
      <Routes>
        <Route path="/shows" element={<Shows />} />
        <Route path="/shows/producing" element={<div data-testid="producing-target">Producing</div>} />
        <Route path="/shows/performing" element={<div data-testid="performing-target">Performing</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('Shows Landing Page', () => {
  beforeEach(() => {
    mockRoleState = { isProducer: true, isPerformer: false };
  });

  it('redirects producers directly to /shows/producing', () => {
    renderShows();
    expect(screen.getByTestId('producing-target')).toBeInTheDocument();
  });

  it('redirects dual-role users directly to /shows/producing', () => {
    mockRoleState = { isProducer: true, isPerformer: true };
    renderShows();
    expect(screen.getByTestId('producing-target')).toBeInTheDocument();
  });

  it('redirects performer-only users directly to /shows/performing', () => {
    mockRoleState = { isProducer: false, isPerformer: true };
    renderShows();
    expect(screen.getByTestId('performing-target')).toBeInTheDocument();
  });
});
