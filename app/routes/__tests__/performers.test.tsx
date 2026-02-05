import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock PerformerProfileCard to simplify rendering and assertions
jest.mock('../../components/performer-profile-card', () => ({
  PerformerProfileCard: ({ performer }: any) => (
    <div data-testid="performer-card">{performer.stageName}</div>
  ),
}));

// Make ProtectedRoute pass-through by default for these tests
jest.mock('../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: any) => <>{children}</>,
}));

// Mock RoleContext to satisfy useRole and exported PERMISSIONS
jest.mock('../../contexts/role-context', () => ({
  useRole: () => ({ hasPermission: () => true }),
  PERMISSIONS: {
    PERFORMER_PROFILES_VIEW: { resource: 'performers', action: 'view' },
    USER_MANAGEMENT: { resource: 'users', action: 'manage' },
  },
}));

// Mock performerService
const mockSearchPerformers = jest.fn();
jest.mock('../../services/performer-service', () => {
  const original = jest.requireActual('../../services/performer-service');
  return {
    ...original,
    performerService: {
      searchPerformers: (...args: any[]) => mockSearchPerformers(...args),
    },
  };
});

// Import the module under test after mocks
import PerformersDirectory from '../performers';

type SearchResult = import('../../services/performer-service').PerformerSearchResult;

const makeResult = (names: string[], page = 1, totalPages = 1): { data: SearchResult; error: null } => ({
  data: {
    performers: names.map((n, i) => ({
      id: `${page}-${i + 1}`,
      userId: `u-${page}-${i + 1}`,
      stageName: n,
      bio: 'bio',
      specialties: ['magic'],
      experienceLevel: 'professional',
      hourlyRate: 100,
      currency: 'USD',
      availabilityStatus: 'available',
      location: { city: 'City', state: 'ST', country: 'USA' },
      socialLinks: {},
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-02'),
    })),
    pagination: { page, limit: 12, totalCount: names.length, totalPages },
    filters: { appliedFilters: {}, availableSpecialties: [], priceRange: { min: 0, max: 1000, currency: 'USD' } },
  },
  error: null,
});

describe('performers route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows loading then renders performers from the service', async () => {
    mockSearchPerformers.mockResolvedValueOnce(makeResult(['Alpha', 'Beta']));

    render(<PerformersDirectory />);

    // Initial loading state
    expect(screen.getByText('Loading performers...')).toBeInTheDocument();

    // Then results
    expect(await screen.findAllByTestId('performer-card')).toHaveLength(2);
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();

    // Summary line
    expect(screen.getByText('Showing 2 performers')).toBeInTheDocument();
  });

  it('displays an error alert and fallback demo performers when service fails', async () => {
    mockSearchPerformers.mockResolvedValueOnce({ data: null, error: { message: 'Boom' } });

    render(<PerformersDirectory />);

    // Alert appears
    expect(await screen.findByRole('alert')).toHaveTextContent('Boom');

    // Fallback demo performers from catch branch
    expect(screen.getByText('Magic Mike')).toBeInTheDocument();
    expect(screen.getByText('Comedy Kate')).toBeInTheDocument();

    // Dismiss alert
    const closeBtn = screen.getByRole('button', { name: /close/i });
    await userEvent.click(closeBtn);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('renders "No performers found" when service returns empty results', async () => {
    mockSearchPerformers.mockResolvedValueOnce(makeResult([]));

    render(<PerformersDirectory />);

    expect(await screen.findByText('No performers found')).toBeInTheDocument();
  });

  it('triggers search with query and resets to page 1', async () => {
    // First load with multiple pages to enable pagination
    mockSearchPerformers
      .mockResolvedValueOnce(makeResult(['A'], 1, 2)) // initial
      .mockResolvedValueOnce(makeResult(['B'], 2, 2)) // after Next
      .mockResolvedValueOnce(makeResult(['C'], 1, 2)); // after Search (reset page)

    render(<PerformersDirectory />);

    // Wait initial and go to page 2
    expect(await screen.findByText('A')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('B')).toBeInTheDocument();

    // Enter query and click Search
    const searchInput = screen.getByPlaceholderText('Search performers by name or bio...');
    await userEvent.clear(searchInput);
    await userEvent.type(searchInput, 'Alice');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    // Should reset to page 1 and fetch
    expect(await screen.findByText('C')).toBeInTheDocument();

    // Last call criteria contains query and page 1
    const lastCallArgs = mockSearchPerformers.mock.calls.at(-1)[0];
    expect(lastCallArgs.query).toBe('Alice');
    expect(lastCallArgs.page).toBe(1);
  });


  it('applies specialty and experience filters and refetches', async () => {
    mockSearchPerformers
      .mockResolvedValueOnce(makeResult(['A'])) // initial
      .mockResolvedValue(makeResult(['A'])); // subsequent calls

    render(<PerformersDirectory />);
    expect(await screen.findByText('A')).toBeInTheDocument();

    // Toggle specialty 'magic'
    await userEvent.click(screen.getByRole('button', { name: 'magic' }));

    await waitFor(() => {
      const last = mockSearchPerformers.mock.calls.at(-1)[0];
      expect(last.specialties).toEqual(['magic']);
    });

    // Toggle experience 'Professional'
    await userEvent.click(screen.getByRole('button', { name: 'Professional' }));

    await waitFor(() => {
      const last = mockSearchPerformers.mock.calls.at(-1)[0];
      expect(last.experienceLevel).toEqual(['professional']);
    });
  });

  it('applies location and price filters and refetches', async () => {
    mockSearchPerformers
      .mockResolvedValueOnce(makeResult(['A'])) // initial
      .mockResolvedValue(makeResult(['A'])); // subsequent

    render(<PerformersDirectory />);
    expect(await screen.findByText('A')).toBeInTheDocument();

    const city = screen.getByPlaceholderText('City');
    const state = screen.getByPlaceholderText('State');
    const min = screen.getByPlaceholderText('Min $/hr');
    const max = screen.getByPlaceholderText('Max $/hr');

    await userEvent.type(city, 'LA');
    await userEvent.type(state, 'CA');
    await userEvent.type(min, '50');
    await userEvent.type(max, '200');

    await waitFor(() => {
      const last = mockSearchPerformers.mock.calls.at(-1)[0];
      expect(last.location).toEqual({ city: 'LA', state: 'CA' });
      expect(last.hourlyRate).toEqual({ min: 50, max: 200 });
    });
  });

  it('clears filters and refetches with defaults', async () => {
    mockSearchPerformers
      .mockResolvedValueOnce(makeResult(['A'])) // initial
      .mockResolvedValue(makeResult(['A'])); // subsequent

    render(<PerformersDirectory />);
    expect(await screen.findByText('A')).toBeInTheDocument();

    // Set inputs to non-default values
    await userEvent.click(screen.getByRole('button', { name: 'magic' }));
    await userEvent.click(screen.getByRole('button', { name: 'Professional' }));

    const city = screen.getByPlaceholderText('City') as HTMLInputElement;
    const state = screen.getByPlaceholderText('State') as HTMLInputElement;
    const min = screen.getByPlaceholderText('Min $/hr') as HTMLInputElement;
    const max = screen.getByPlaceholderText('Max $/hr') as HTMLInputElement;
    await userEvent.type(city, 'Austin');
    await userEvent.type(state, 'TX');
    await userEvent.type(min, '75');
    await userEvent.type(max, '300');

    // Clear filters
    await userEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));

    // Inputs reset
    expect(city.value).toBe('');
    expect(state.value).toBe('');
    expect(min.value).toBe('');
    expect(max.value).toBe('');

    // Criteria back to defaults
    await waitFor(() => {
      const last = mockSearchPerformers.mock.calls.at(-1)[0];
      expect(last.specialties).toBeUndefined();
      expect(last.experienceLevel).toBeUndefined();
      expect(last.location).toBeUndefined();
      expect(last.hourlyRate).toBeUndefined();
      expect(last.page).toBe(1);
    });
  });

  it('provides pagination controls and updates page on click', async () => {
    mockSearchPerformers
      .mockResolvedValueOnce(makeResult(['A'], 1, 2))
      .mockResolvedValueOnce(makeResult(['B'], 2, 2));

    render(<PerformersDirectory />);

    // Page 1 view
    expect(await screen.findByText('A')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    // Go to page 2
    const next = screen.getByRole('button', { name: 'Next' });
    await userEvent.click(next);
    expect(await screen.findByText('B')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).not.toBeDisabled();
  });

  it('refresh button triggers a refetch', async () => {
    mockSearchPerformers
      .mockResolvedValueOnce(makeResult(['A']))
      .mockResolvedValueOnce(makeResult(['A']));

    render(<PerformersDirectory />);
    expect(await screen.findByText('A')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(mockSearchPerformers).toHaveBeenCalledTimes(2));
  });
});
