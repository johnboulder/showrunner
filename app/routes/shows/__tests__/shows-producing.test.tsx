// Shows Producing Page Tests - T032
// Tests for shows-producing page: shows list renders, filters by active org context

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const mockShowsService = {
  getShows: jest.fn(),
  createShow: jest.fn(),
  archiveShow: jest.fn(),
  unarchiveShow: jest.fn(),
  deleteShow: jest.fn(),
  getShowShares: jest.fn(),
};

jest.mock('../../../services/shows-service', () => {
  const actual = jest.requireActual('../../../services/shows-service');
  return {
    ...actual,
    get showsService() { return mockShowsService; },
  };
});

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

let mockIsAdmin = false;
let mockIsProducer = true;
let mockIsModerator = false;
jest.mock('../../../contexts/role-context', () => ({
  useRole: () => ({ isAdmin: mockIsAdmin, isProducer: mockIsProducer, isModerator: mockIsModerator }),
}));

jest.mock('../../../components/protected-route', () => ({
  ProtectedRoute: ({
    children,
    customAccessCheck,
    accessDeniedMessage,
  }: {
    children: React.ReactNode;
    customAccessCheck?: () => boolean;
    accessDeniedMessage?: string;
  }) => {
    if (customAccessCheck && !customAccessCheck()) {
      return <div>{accessDeniedMessage || 'Access Denied'}</div>;
    }
    return <>{children}</>;
  },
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
    mockIsAdmin = false;
    mockIsProducer = true;
    mockIsModerator = false;
    mockShowsService.getShows.mockResolvedValue({ data: [], error: null });
    mockShowsService.getShowShares.mockResolvedValue({ data: [], error: null });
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

  it('archives an active show instead of deleting it', async () => {
    mockShowsService.getShows.mockResolvedValueOnce({
      data: [{ id: 'show-1', title: 'Comedy Night', created_at: '2026-01-01' }],
      error: null,
    });
    mockShowsService.archiveShow.mockResolvedValueOnce({ data: { id: 'show-1', is_archived: true }, error: null });
    jest.spyOn(window, 'confirm').mockReturnValueOnce(true);

    renderWithRouter();

    const archiveBtn = await screen.findByRole('button', { name: 'Archive Comedy Night' });
    expect(screen.queryByRole('button', { name: 'Delete Comedy Night' })).not.toBeInTheDocument();

    fireEvent.click(archiveBtn);
    await waitFor(() => {
      expect(mockShowsService.archiveShow).toHaveBeenCalledWith('show-1');
      expect(screen.queryByText('Comedy Night')).not.toBeInTheDocument();
    });
  });

  it('switches to Archived Shows tab and supports Restore and permanent Delete', async () => {
    mockShowsService.getShows
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({
        data: [
          { id: 'arch-1', title: 'Old Show', created_at: '2026-01-01', updated_at: '2026-01-02', archived_at: '2026-01-02' },
          { id: 'arch-2', title: 'Gone Show', created_at: '2026-01-01', updated_at: '2026-01-02', archived_at: '2026-01-02' },
        ],
        error: null,
      });
    mockShowsService.unarchiveShow.mockResolvedValueOnce({ data: { id: 'arch-1', is_archived: false }, error: null });
    mockShowsService.deleteShow.mockResolvedValueOnce({ error: null });
    jest.spyOn(window, 'confirm').mockReturnValueOnce(true);

    renderWithRouter();

    fireEvent.click(await screen.findByText('Archived Shows'));

    await waitFor(() => {
      expect(mockShowsService.getShows).toHaveBeenCalledWith('org-1', { archivedOnly: true });
      expect(screen.getByText('Old Show')).toBeInTheDocument();
      expect(screen.getByText('Gone Show')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Restore Old Show' }));
    await waitFor(() => {
      expect(mockShowsService.unarchiveShow).toHaveBeenCalledWith('arch-1');
      expect(screen.queryByText('Old Show')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Gone Show' }));
    await waitFor(() => {
      expect(mockShowsService.deleteShow).toHaveBeenCalledWith('arch-2');
      expect(screen.queryByText('Gone Show')).not.toBeInTheDocument();
    });
  });

  it('displays Shared badge and hides Archive button for non-owner editor/viewer shows', async () => {
    mockShowsService.getShows.mockResolvedValueOnce({
      data: [{ id: 'shared-1', title: 'Shared Show', created_by: 'other-user', created_at: '2026-01-01' }],
      error: null,
    });
    mockShowsService.getShowShares.mockResolvedValueOnce({
      data: [{ id: 'sh-1', show_id: 'shared-1', user_id: 'user-1', email: 'me@x.com', role: 'editor', created_at: '2026-01-01' }],
      error: null,
    });

    renderWithRouter();

    expect(await screen.findByText('Shared Show')).toBeInTheDocument();
    expect(screen.getByText('Shared')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive Shared Show' })).not.toBeInTheDocument();
  });

  it('blocks performer-only users with Access Denied message', async () => {
    mockIsProducer = false;
    mockIsAdmin = false;
    mockIsModerator = false;

    renderWithRouter();

    expect(
      await screen.findByText('Only producers and administrators can access producing shows.')
    ).toBeInTheDocument();
  });

  it('allows moderator and admin users to render ShowsProducing', async () => {
    mockIsProducer = false;
    mockIsModerator = true;

    renderWithRouter();
    expect(await screen.findByText(/my shows/i)).toBeInTheDocument();
  });

  it('displays an error alert when creating a show without an active organization', async () => {
    mockUseOrg.activeOrg = null;
    renderWithRouter();

    fireEvent.click(await screen.findByRole('button', { name: /\+ create new show/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter show title/i), {
      target: { value: 'Orphaned Show' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^create show$/i }));

    expect(
      await screen.findByText('No active organization found for your account. Please refresh or contact support.')
    ).toBeInTheDocument();
    expect(mockShowsService.createShow).not.toHaveBeenCalled();
  });

  it('displays the error message returned by showsService.createShow', async () => {
    mockShowsService.createShow.mockResolvedValueOnce({
      data: null,
      error: { message: 'new row violates row-level security policy for table "shows"' },
    });

    renderWithRouter();

    fireEvent.click(await screen.findByRole('button', { name: /\+ create new show/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter show title/i), {
      target: { value: 'Failing Show' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^create show$/i }));

    expect(
      await screen.findByText('new row violates row-level security policy for table "shows"')
    ).toBeInTheDocument();
  });
});
