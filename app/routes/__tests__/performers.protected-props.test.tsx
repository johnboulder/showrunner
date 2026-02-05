import React from 'react';
import { render, screen } from '@testing-library/react';

// Mock ProtectedRoute to render the accessDeniedMessage prop directly
jest.mock('../../components/protected-route', () => ({
  ProtectedRoute: ({ accessDeniedMessage, children }: any) => (
    <>
      <div data-testid="protected-message">{accessDeniedMessage}</div>
      {children}
    </>
  ),
}));

// Mock PerformerProfileCard to avoid irrelevant rendering complexity
jest.mock('../../components/performer-profile-card', () => ({
  PerformerProfileCard: ({ performer }: any) => (
    <div data-testid="card-stub">{performer?.stageName ?? 'stub'}</div>
  ),
}));

// Mock RoleContext to avoid permission checks in children
jest.mock('../../contexts/role-context', () => ({
  useRole: () => ({ hasPermission: () => true }),
  PERMISSIONS: {
    PERFORMER_PROFILES_VIEW: { resource: 'performers', action: 'view' },
  },
}));

// Mock performerService to avoid network
jest.mock('../../services/performer-service', () => ({
  performerService: {
    searchPerformers: () => Promise.resolve({ data: { performers: [], pagination: { page: 1, limit: 12, totalCount: 0, totalPages: 1 }, filters: { appliedFilters: {}, availableSpecialties: [], priceRange: { min: 0, max: 1000, currency: 'USD' } } }, error: null }),
  },
}));

import PerformersDirectory from '../performers';

describe('performers route protected wiring', () => {
  it('passes the accessDeniedMessage to ProtectedRoute', async () => {
    render(<PerformersDirectory />);

    const el = await screen.findByTestId('protected-message');
    expect(el).toHaveTextContent(
      'You need performer view permissions to access the performer directory.'
    );
  });
});
