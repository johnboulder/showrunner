import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Show } from '~/services/shows-service';
import { ShowSettingsModal } from '../show-settings-modal';
import { DEFAULT_MESSAGE_TEMPLATE, DEFAULT_BOOKING_MESSAGE_TEMPLATE } from '../../utils/message-template';
import { DEFAULT_PERFORMANCE_TIME } from '../../utils/performance-time';

const baseShow: Show = {
  id: 'show-1',
  created_by: 'user-1',
  org_id: 'org-1',
  title: 'Friday Night Comedy',
  description: 'Weekly showcase',
  default_performer_time: null,
  message_template: null,
  is_archived: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('ShowSettingsModal', () => {
  it('prefills defaults when show settings are null', () => {
    render(
      <ShowSettingsModal
        open={true}
        show={baseShow}
        onClose={jest.fn()}
        onSave={jest.fn()}
      />
    );

    expect(screen.getByLabelText('Default Performer Time')).toHaveValue(DEFAULT_PERFORMANCE_TIME);
    expect(screen.getByLabelText('Group Chat Message Template')).toHaveValue(DEFAULT_MESSAGE_TEMPLATE);
    expect(screen.getByLabelText('Booking Message Template')).toHaveValue(DEFAULT_BOOKING_MESSAGE_TEMPLATE);
    expect(screen.getByText('[Performer]')).toBeInTheDocument();
    expect(screen.getByText('[Time]')).toBeInTheDocument();
    expect(screen.getByText('[Date]')).toBeInTheDocument();
    expect(screen.getByText('[Show]')).toBeInTheDocument();
    expect(screen.getByText('[TicketLink]')).toBeInTheDocument();
  });

  it('shows validation error on invalid performer time and does not call onSave', async () => {
    const onSave = jest.fn();
    render(
      <ShowSettingsModal
        open={true}
        show={baseShow}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );

    const timeInput = screen.getByLabelText('Default Performer Time');
    await userEvent.clear(timeInput);
    await userEvent.type(timeInput, '0m');
    await userEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid positive duration/i);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('normalizes valid time and saves custom template', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(
      <ShowSettingsModal
        open={true}
        show={baseShow}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );

    const timeInput = screen.getByLabelText('Default Performer Time');
    const templateInput = screen.getByLabelText('Group Chat Message Template');
    const bookingInput = screen.getByLabelText('Booking Message Template');
    await userEvent.clear(timeInput);
    await userEvent.type(timeInput, '7');
    fireEvent.change(templateInput, { target: { value: 'Lineup [Show] on [Date] [TicketLink]' } });
    fireEvent.change(bookingInput, { target: { value: 'Hey [Performer], [Time] on [Date]' } });

    await userEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        default_performer_time: '7m',
        message_template: 'Lineup [Show] on [Date] [TicketLink]',
        booking_message_template: 'Hey [Performer], [Time] on [Date]',
      });
    });
  });
});
