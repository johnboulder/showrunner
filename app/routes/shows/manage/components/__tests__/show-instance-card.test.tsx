import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ShowInstanceCard } from '../show-instance-card';
import { showsService } from '~/services/shows-service';
import { contactLogService } from '~/services/contact-log-service';
import type { ShowInstance, ShowInstancePerformer } from '~/services/shows-service';

// Mock the services and contexts
jest.mock('~/services/shows-service', () => ({
  showsService: {
    deleteShowInstance: jest.fn(),
  },
}));

jest.mock('~/services/contact-log-service', () => ({
  contactLogService: {
    sendConfirmationRequest: jest.fn(),
  },
}));

const mockAuth = {
  isAuthenticated: true,
  isLoading: false,
  isRecoverySession: false,
  user: { id: 'user-1', email: 'test@example.com' },
  signIn: jest.fn(),
  signOut: jest.fn(),
  resetPassword: jest.fn(),
  updatePassword: jest.fn(),
  getToken: jest.fn(),
  getUserId: jest.fn(),
  completePasswordRecovery: jest.fn(),
};

const mockRole = {
  role: 'producer' as const,
  isLoading: false,
  hasRole: jest.fn(),
  hasRoleOrHigher: jest.fn(),
  hasPermission: jest.fn(),
  checkPermissionAsync: jest.fn(),
  assignRole: jest.fn(),
  removeRole: jest.fn(),
  isAdmin: false,
  isModerator: false,
  isProducer: true,
  isPerformer: false,
};

jest.mock('~/contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('~/contexts/role-context', () => ({
  useRole: () => mockRole,
}));

jest.mock('../editable-list', () => ({
  EditableList: ({ items, onChange, onDirtyStateChange, times: _times, onTimesChange: _onTimesChange }: any) => (
    <div data-testid="editable-list">
      <div data-testid="list-items">{items.join(',')}</div>
      <button
        onClick={() => {
          onChange([...items, 'New Item']);
          onDirtyStateChange(true);
        }}
      >
        Add Item
      </button>
      <button
        onClick={() => {
          onChange(items.slice(0, -1));
          onDirtyStateChange(true);
        }}
      >
        Remove Item
      </button>
    </div>
  ),
}));

describe('ShowInstanceCard', () => {
  const mockShowInstance: ShowInstance = {
    id: 'show-1',
    show_id: 'parent-show-1',
    created_by: 'user-1',
    show_date: '2026-02-15T19:30:00.000Z',
    notes: 'Test show notes',
    created_at: '2026-01-01T10:00:00.000Z',
    updated_at: '2026-01-01T10:00:00.000Z',
  };

  const mockOnListItemsChange = jest.fn();
  const mockOnDirtyChange = jest.fn();
  const mockOnSave = jest.fn();
  const mockOnDelete = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.user = { id: 'user-1', email: 'test@example.com' };
    mockRole.isAdmin = false;
    window.confirm = jest.fn(() => true);
    window.alert = jest.fn();
  });

  describe('Rendering', () => {
    it('should render show instance with date and time', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      // Check date is rendered
      expect(screen.getByText('2/15/2026')).toBeInTheDocument();
      // Check time is rendered (format varies by timezone; just verify :30 appears)
      expect(screen.getByText(/:30/)).toBeInTheDocument();
    });

    it('should render notes when present', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByText('Test show notes')).toBeInTheDocument();
    });

    it('should not render notes section when notes are absent', () => {
      const instanceWithoutNotes = { ...mockShowInstance, notes: undefined };

      render(
        <ShowInstanceCard
          instance={instanceWithoutNotes}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.queryByText('Test show notes')).not.toBeInTheDocument();
    });

    it('should render notes section when notes are empty string', () => {
      const instanceWithEmptyNotes = { ...mockShowInstance, notes: '' };

      render(
        <ShowInstanceCard
          instance={instanceWithEmptyNotes}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      // Empty string is falsy, so notes should not be rendered
      expect(screen.queryByText('Test show notes')).not.toBeInTheDocument();
    });

    it('should render EditableList component', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={['Item 1', 'Item 2']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByTestId('editable-list')).toBeInTheDocument();
      expect(screen.getByTestId('list-items')).toHaveTextContent('Item 1,Item 2');
    });

    it('should not render created_at date', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      // Should not display the created_at date
      expect(screen.queryByText('1/1/2026')).not.toBeInTheDocument();
    });
  });

  describe('Save Button', () => {
    it('should not show save button when not dirty', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.queryByText('Save Changes')).not.toBeInTheDocument();
    });

    it('should show save button when dirty', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={true}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByText('Save Changes')).toBeInTheDocument();
    });

    it('should call onSave when save button is clicked', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={true}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      fireEvent.click(screen.getByText('Save Changes'));
      expect(mockOnSave).toHaveBeenCalledTimes(1);
    });

    it('should show "Saving..." text when isSaving is true', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={true}
          onDirtyChange={mockOnDirtyChange}
          isSaving={true}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByText('Saving...')).toBeInTheDocument();
      expect(screen.queryByText('Save Changes')).not.toBeInTheDocument();
    });

    it('should disable save button when saving', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={true}
          onDirtyChange={mockOnDirtyChange}
          isSaving={true}
          onSave={mockOnSave}
        />
      );

      const saveButton = screen.getByText('Saving...').closest('button');
      expect(saveButton).toBeDisabled();
    });
  });

  describe('Delete Functionality', () => {
    it('should show delete button for owner of the instance', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      const deleteButton = screen.getByTitle('Delete show instance');
      expect(deleteButton).toBeInTheDocument();
    });

    it('should show delete button for admin even if not owner', () => {
      mockRole.isAdmin = true;
      mockAuth.user = { id: 'different-user', email: 'admin@example.com' };

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByTitle('Delete show instance')).toBeInTheDocument();
    });

    it('should not show delete button for non-owner non-admin', () => {
      mockAuth.user = { id: 'different-user', email: 'other@example.com' };
      mockRole.isAdmin = false;

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByTitle('Delete show instance')).not.toBeInTheDocument();
    });

    it('should not show delete button when user is null', () => {
      const originalUser = mockAuth.user;
      (mockAuth as any).user = null;

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByTitle('Delete show instance')).not.toBeInTheDocument();

      // Restore original user
      mockAuth.user = originalUser;
    });

    it('should show confirmation dialog when delete button is clicked', async () => {
      (showsService.deleteShowInstance as jest.Mock).mockResolvedValue({ error: null });

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      fireEvent.click(screen.getByTitle('Delete show instance'));

      expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete this show instance?');
    });

    it('should call deleteShowInstance service when confirmed', async () => {
      (window.confirm as jest.Mock).mockReturnValue(true);
      (showsService.deleteShowInstance as jest.Mock).mockResolvedValue({ error: null });

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      fireEvent.click(screen.getByTitle('Delete show instance'));

      await waitFor(() => {
        expect(showsService.deleteShowInstance).toHaveBeenCalledWith('show-1');
      });
    });

    it('should not delete when confirmation is cancelled', async () => {
      (window.confirm as jest.Mock).mockReturnValue(false);

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      fireEvent.click(screen.getByTitle('Delete show instance'));

      expect(showsService.deleteShowInstance).not.toHaveBeenCalled();
    });

    it('should call onDelete callback after successful deletion', async () => {
      (window.confirm as jest.Mock).mockReturnValue(true);
      (showsService.deleteShowInstance as jest.Mock).mockResolvedValue({ error: null });

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      fireEvent.click(screen.getByTitle('Delete show instance'));

      await waitFor(() => {
        expect(mockOnDelete).toHaveBeenCalledWith('show-1');
      });
    });

    it('should show alert on deletion error', async () => {
      (window.confirm as jest.Mock).mockReturnValue(true);
      (showsService.deleteShowInstance as jest.Mock).mockResolvedValue({
        error: { message: 'Database error' },
      });

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      fireEvent.click(screen.getByTitle('Delete show instance'));

      await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('Failed to delete show instance: Database error');
      });
    });

    it('should show generic alert on deletion exception', async () => {
      (window.confirm as jest.Mock).mockReturnValue(true);
      (showsService.deleteShowInstance as jest.Mock).mockRejectedValue(new Error('Network error'));

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      fireEvent.click(screen.getByTitle('Delete show instance'));

      await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('Failed to delete show instance');
      });
    });

    it('should disable delete button while deleting', async () => {
      (window.confirm as jest.Mock).mockReturnValue(true);
      (showsService.deleteShowInstance as jest.Mock).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ error: null }), 100))
      );

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDelete={mockOnDelete}
        />
      );

      const deleteButton = screen.getByTitle('Delete show instance');
      fireEvent.click(deleteButton);

      await waitFor(() => {
        expect(deleteButton).toBeDisabled();
      });
    });
  });

  describe('EditableList Integration', () => {
    it('should pass listItems to EditableList', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={['Performer 1', 'Performer 2']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByTestId('list-items')).toHaveTextContent('Performer 1,Performer 2');
    });

    it('should call onListItemsChange when list changes', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={['Item 1']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      fireEvent.click(screen.getByText('Add Item'));

      expect(mockOnListItemsChange).toHaveBeenCalledWith(['Item 1', 'New Item']);
    });

    it('should call onDirtyChange when list becomes dirty', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={['Item 1']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      fireEvent.click(screen.getByText('Add Item'));

      expect(mockOnDirtyChange).toHaveBeenCalledWith(true);
    });
  });

  describe('Date Formatting', () => {
    it('should format date correctly for different timezones', () => {
      const instance = {
        ...mockShowInstance,
        show_date: '2026-12-31T23:59:00.000Z',
      };

      render(
        <ShowInstanceCard
          instance={instance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      // Date should be rendered (format may vary by locale)
      const dateText = screen.getByText(/12\/31\/2026|31\/12\/2026/);
      expect(dateText).toBeInTheDocument();
    });

    it('should format time in 12-hour format with AM/PM', () => {
      const morningInstance = {
        ...mockShowInstance,
        show_date: '2026-02-15T09:00:00.000Z',
      };

      render(
        <ShowInstanceCard
          instance={morningInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      // Should show time with AM/PM
      const timeText = screen.getByText(/AM|PM/);
      expect(timeText).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing onDelete prop gracefully', async () => {
      (window.confirm as jest.Mock).mockReturnValue(true);
      (showsService.deleteShowInstance as jest.Mock).mockResolvedValue({ error: null });

      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      fireEvent.click(screen.getByTitle('Delete show instance'));

      await waitFor(() => {
        expect(showsService.deleteShowInstance).toHaveBeenCalledWith('show-1');
      });

      // Should not throw error even if onDelete is not provided
    });

    it('should handle very long notes', () => {
      const longNotes = 'A'.repeat(1000);
      const instanceWithLongNotes = { ...mockShowInstance, notes: longNotes };

      render(
        <ShowInstanceCard
          instance={instanceWithLongNotes}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByText(longNotes)).toBeInTheDocument();
    });

    it('should handle empty list items', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByTestId('list-items')).toHaveTextContent('');
    });
  });

  describe('Discard Changes Button', () => {
    const mockOnDiscard = jest.fn();

    beforeEach(() => {
      mockOnDiscard.mockClear();
    });

    it('should not render Discard Changes button when isDirty is false', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDiscard={mockOnDiscard}
        />
      );

      expect(screen.queryByTestId('discard-changes-button')).not.toBeInTheDocument();
    });

    it('should render Discard Changes button when isDirty is true', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={true}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDiscard={mockOnDiscard}
        />
      );

      expect(screen.getByTestId('discard-changes-button')).toBeInTheDocument();
    });

    it('should call onDiscard when Discard Changes button is clicked', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={true}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDiscard={mockOnDiscard}
        />
      );

      fireEvent.click(screen.getByTestId('discard-changes-button'));
      expect(mockOnDiscard).toHaveBeenCalledTimes(1);
    });

    it('should render both Save Changes and Discard Changes side-by-side when isDirty is true', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={true}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDiscard={mockOnDiscard}
        />
      );

      expect(screen.getByTestId('save-changes-button')).toBeInTheDocument();
      expect(screen.getByTestId('discard-changes-button')).toBeInTheDocument();
    });

    it('should not render Discard Changes button at all when isDirty is false', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={[]}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          onDiscard={mockOnDiscard}
        />
      );

      expect(screen.queryByTestId('discard-changes-button')).not.toBeInTheDocument();
      expect(screen.queryByText('Discard Changes')).not.toBeInTheDocument();
    });
  });

  describe('Performer Status Badges (US4)', () => {
    const makePerformer = (overrides: Partial<ShowInstancePerformer> = {}): ShowInstancePerformer => ({
      id: 'perf-1',
      show_instance_id: 'show-1',
      performer_id: 'performer-1',
      position: 0,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      invited_at: '2026-01-01T00:00:00.000Z',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
      performer_profile: {
        id: 'performer-1',
        user_id: 'user-2',
        stage_name: 'Comic One',
        specialties: [],
      },
      ...overrides,
    });

    it('should render status badges when instance has performers', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ id: 'p1', booking_status: 'confirmed', performer_profile: { id: 'pp1', user_id: 'u1', stage_name: 'Comic One', specialties: [] } }),
          makePerformer({ id: 'p2', booking_status: 'pending', performer_profile: { id: 'pp2', user_id: 'u2', stage_name: 'Comic Two', specialties: [] } }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One', 'Comic Two']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByText('Confirmed')).toBeInTheDocument();
      expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    it('should render Unavailable badge for declined performers', () => {
      const instanceWithDeclined: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ booking_status: 'declined' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithDeclined}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.getByText('Unavailable')).toBeInTheDocument();
    });

    it('should not render performer badges section when no performers exist', () => {
      render(
        <ShowInstanceCard
          instance={mockShowInstance}
          listItems={['Item 1']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.queryByTestId('performer-badges')).not.toBeInTheDocument();
    });

    it('should display performer stage name alongside their badge', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ booking_status: 'confirmed', performer_profile: { id: 'pp1', user_id: 'u1', stage_name: 'Funny McFunnerson', specialties: [] } }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Funny McFunnerson']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      const badgesSection = screen.getByTestId('performer-badges');
      expect(badgesSection).toHaveTextContent('Funny McFunnerson');
      expect(badgesSection).toHaveTextContent('Confirmed');
    });
  });

  describe('Contact Tracking Display (US5)', () => {
    const makePerformer = (overrides: Partial<ShowInstancePerformer> = {}): ShowInstancePerformer => ({
      id: 'perf-1',
      show_instance_id: 'show-1',
      performer_id: 'performer-1',
      position: 0,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      invited_at: '2026-01-01T00:00:00.000Z',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
      performer_profile: {
        id: 'performer-1',
        user_id: 'user-2',
        stage_name: 'Comic One',
        specialties: [],
      },
      ...overrides,
    });

    it('should display "Contacted" indicator when performer has contact summaries', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[{
            performer_id: 'perf-1',
            show_instance_id: 'show-1',
            last_contacted_at: '2026-01-15T10:30:00Z',
            last_contact_type: 'email',
            last_message_type: 'confirmation_request',
            total_contacts: 2,
          }]}
        />
      );

      expect(screen.getByText(/contacted/i)).toBeInTheDocument();
      expect(screen.getByText(/email/i)).toBeInTheDocument();
    });

    it('should display "Not Contacted" when performer has no contact summaries', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[]}
        />
      );

      expect(screen.getByText(/not contacted/i)).toBeInTheDocument();
    });

    it('should display contact method and timestamp for contacted performers', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'confirmed' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[{
            performer_id: 'perf-1',
            show_instance_id: 'show-1',
            last_contacted_at: '2026-01-15T10:30:00Z',
            last_contact_type: 'sms',
            last_message_type: 'reminder',
            total_contacts: 1,
          }]}
        />
      );

      expect(screen.getByText(/sms/i)).toBeInTheDocument();
      expect(screen.getByText(/1\/15\/2026/)).toBeInTheDocument();
    });

    it('should not render contact tracking when contactSummaries prop is not provided', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
        />
      );

      expect(screen.queryByText(/not contacted/i)).not.toBeInTheDocument();
    });
  });

  describe('Send Confirmation Button (US6)', () => {
    const makePerformer = (overrides: Partial<ShowInstancePerformer> = {}): ShowInstancePerformer => ({
      id: 'perf-1',
      show_instance_id: 'show-1',
      performer_id: 'performer-1',
      position: 0,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      invited_at: '2026-01-01T00:00:00.000Z',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
      performer_profile: {
        id: 'performer-1',
        user_id: 'user-2',
        stage_name: 'Comic One',
        specialties: [],
      },
      ...overrides,
    });

    it('should render "Send Confirmation" button for each performer when contactSummaries is provided', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[]}
        />
      );

      expect(screen.getByRole('button', { name: /send confirmation/i })).toBeInTheDocument();
    });

    it('should render "Resend Confirmation" when performer already has a confirmation contact', () => {
      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[{
            performer_id: 'perf-1',
            show_instance_id: 'show-1',
            last_contacted_at: '2026-01-15T10:30:00Z',
            last_contact_type: 'email',
            last_message_type: 'confirmation_request',
            total_contacts: 1,
          }]}
        />
      );

      expect(screen.getByRole('button', { name: /resend confirmation/i })).toBeInTheDocument();
    });

    it('should call sendConfirmationRequest when button is clicked', async () => {
      const mockLog = {
        id: 'log-1',
        show_instance_id: 'show-1',
        performer_id: 'perf-1',
        contacted_by: 'user-1',
        contact_type: 'email',
        message_type: 'confirmation_request',
        created_at: '2026-01-20T10:00:00Z',
      };
      (contactLogService.sendConfirmationRequest as jest.Mock).mockResolvedValue({ data: mockLog, error: null });

      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[]}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /send confirmation/i }));

      await waitFor(() => {
        expect(contactLogService.sendConfirmationRequest).toHaveBeenCalledWith('show-1', 'perf-1');
      });
    });

    it('should update button to "Resend Confirmation" after successful send', async () => {
      const mockLog = {
        id: 'log-1',
        show_instance_id: 'show-1',
        performer_id: 'perf-1',
        contacted_by: 'user-1',
        contact_type: 'email',
        message_type: 'confirmation_request',
        created_at: '2026-01-20T10:00:00Z',
      };
      (contactLogService.sendConfirmationRequest as jest.Mock).mockResolvedValue({ data: mockLog, error: null });

      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[]}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /send confirmation/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /resend confirmation/i })).toBeInTheDocument();
      });
    });

    it('should show error alert when sendConfirmationRequest fails', async () => {
      (contactLogService.sendConfirmationRequest as jest.Mock).mockResolvedValue({
        data: null,
        error: { message: 'Failed to send' },
      });

      const instanceWithPerformers: ShowInstance = {
        ...mockShowInstance,
        performers: [
          makePerformer({ performer_id: 'perf-1', booking_status: 'pending' }),
        ],
      };

      render(
        <ShowInstanceCard
          instance={instanceWithPerformers}
          listItems={['Comic One']}
          onListItemsChange={mockOnListItemsChange}
          isDirty={false}
          onDirtyChange={mockOnDirtyChange}
          isSaving={false}
          onSave={mockOnSave}
          contactSummaries={[]}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /send confirmation/i }));

      await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('Failed to send confirmation: Failed to send');
      });
    });
  });
});

