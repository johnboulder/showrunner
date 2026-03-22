// Shows Producing Page Tests - T032
// Tests for shows-producing page: shows list renders, filters by active org context

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const mockShowsService = {
  getShows: jest.fn(),
  createShow: jest.fn(),
};

jest.mock('../../../services/shows-service', () => ({
  get showsService() { return mockShowsService; },
}));

const mockUseOrg = {
  activeOrg: { id: 'org-1', name: 'Test Org' } as { id: string; name: string } | null,
  organizations: [{ id: 'org-1', name: 'Test Org' }],
  setActiveOrg: jest.fn(),
  isLoading: false,
};

jest.mock('../../../contexts/org-context', () => ({
  useOrg: () => mockUseOrg,
}));

jest.mock('../../../contexts/supabase-auth-context', () => ({
  useAuth: () => ({ user: { id: 'user-1' }, isAuthenticated: true, isLoading: false }),
}));

jest.mock('../../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import ShowsProducing from '../shows-producing';

const renderWithRouter = () =>
  render(
    <MemoryRouter>
      <ShowsProducing />
    </MemoryRouter>
  );

describe('Shows Producing Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockShowsService.getShows.mockResolvedValue({ data: [], error: null });
    mockUseOrg.activeOrg = { id: 'org-1', name: 'Test Org' };
  });

  it('should render the shows list heading', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText(/my shows|producing/i)).toBeInTheDocument();
    });
  });

  it('should call getShows with active org id', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(mockShowsService.getShows).toHaveBeenCalledWith('org-1');
    });
  });

  it('should display shows from the service', async () => {
    mockShowsService.getShows.mockResolvedValueOnce({
      data: [
        { id: 'show-1', title: 'Comedy Night', created_at: '2026-01-01' },
        { id: 'show-2', title: 'Open Mic', created_at: '2026-01-02' },
      ],
      error: null,
    });

    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Comedy Night')).toBeInTheDocument();
      expect(screen.getByText('Open Mic')).toBeInTheDocument();
    });
  });

  it('should show empty state when no shows exist', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText(/no shows/i)).toBeInTheDocument();
    });
  });

  it('should have a create show button', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /create new show/i })).toBeInTheDocument();
    });
  });
});
