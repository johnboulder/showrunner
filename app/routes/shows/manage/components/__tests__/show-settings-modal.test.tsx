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
  address: null,
  call_time_offset_minutes: null,
  message_template: null,
  booking_message_template: null,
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
    expect(screen.getByLabelText('Venue / Address')).toHaveValue('');
    expect(screen.getByLabelText('Call Time (minutes before show)')).toHaveValue(15);
    expect(screen.getByLabelText('Group Chat Message Template')).toHaveValue(DEFAULT_MESSAGE_TEMPLATE);
    expect(screen.getByLabelText('Booking Message Template')).toHaveValue(DEFAULT_BOOKING_MESSAGE_TEMPLATE);
    expect(screen.getByText('[Show]')).toBeInTheDocument();
    expect(screen.getByText('[Date]')).toBeInTheDocument();
    expect(screen.getByText('[Time]')).toBeInTheDocument();
    expect(screen.getByText('[Address]')).toBeInTheDocument();
    expect(screen.getByText('[CallTime]')).toBeInTheDocument();
    expect(screen.getByText('[TicketLink]')).toBeInTheDocument();
    expect(screen.queryByText('[Performer]')).not.toBeInTheDocument();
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

  it('shows validation error on invalid call time offset and does not call onSave', async () => {
    const onSave = jest.fn();
    render(
      <ShowSettingsModal
        open={true}
        show={baseShow}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );

    const callTimeInput = screen.getByLabelText('Call Time (minutes before show)');
    fireEvent.change(callTimeInput, { target: { value: '-5' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/call time/i);
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(callTimeInput, { target: { value: '12.5' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/call time/i);
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(callTimeInput, { target: { value: '' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/call time/i);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves normalized settings including address and call_time_offset_minutes', async () => {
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
    const addressInput = screen.getByLabelText('Venue / Address');
    const callTimeInput = screen.getByLabelText('Call Time (minutes before show)');
    const templateInput = screen.getByLabelText('Group Chat Message Template');
    const bookingInput = screen.getByLabelText('Booking Message Template');

    await userEvent.clear(timeInput);
    await userEvent.type(timeInput, '7');
    fireEvent.change(addressInput, { target: { value: '  123 Main St  ' } });
    fireEvent.change(callTimeInput, { target: { value: '30' } });
    fireEvent.change(templateInput, { target: { value: 'Lineup [Show] on [Date] [Time] @ [Address] ([CallTime])' } });
    fireEvent.change(bookingInput, { target: { value: 'Hey! [Show] on [Date] at [Time]?' } });

    await userEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        default_performer_time: '7m',
        address: '123 Main St',
        call_time_offset_minutes: 30,
        message_template: 'Lineup [Show] on [Date] [Time] @ [Address] ([CallTime])',
        booking_message_template: 'Hey! [Show] on [Date] at [Time]?',
      });
    });
  });

  it('saves blank address as null', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(
      <ShowSettingsModal
        open={true}
        show={{ ...baseShow, address: 'Old Address' }}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );

    const addressInput = screen.getByLabelText('Venue / Address');
    fireEvent.change(addressInput, { target: { value: '   ' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          address: null,
        })
      );
    });
  });
});
