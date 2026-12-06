import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LineupSlotCell } from '../lineup-slot-cell';
import type { ShowInstancePerformer } from '~/services/shows-service';
import type { PerformerProfile } from '~/services/performer-service';
import type { PerformerStats } from '../../utils/performer-stats';

const makeSlot = (overrides: Partial<ShowInstancePerformer> = {}): ShowInstancePerformer => ({
  id: 'sip-1',
  show_instance_id: 'inst-1',
  performer_id: 'p-1',
  position: 0,
  performance_role: null,
  booking_status: 'pending',
  payment_currency: 'USD',
  payment_status: 'unpaid',
  performance_time: '10m',
  invited_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  performer_profile: {
    id: 'p-1',
    user_id: '',
    stage_name: 'Claire Sundbye',
    specialties: [],
  },
  ...overrides,
});

const catalog: PerformerProfile[] = [
  {
    id: 'p-1',
    userId: null,
    stageName: 'Claire Sundbye',
    specialties: [],
    experienceLevel: 'beginner',
    currency: 'USD',
    availabilityStatus: 'available',
    location: {},
    socialLinks: {},
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  },
];

describe('LineupSlotCell', () => {
  it('renders Option B status stripes, dropped strikethrough + 0m pill, and conditional drop warning badge', () => {
    const statsNoDrops = new Map<string, PerformerStats>([
      ['p-1', { performerId: 'p-1', bookedCount: 7, confirmedCount: 7, dropCount: 0, lastBookedDate: '2026-03-02T20:00:00Z' }],
    ]);

    const { rerender, container } = render(
      <LineupSlotCell
        slotPerformersEntry={makeSlot({ booking_status: 'confirmed' })}
        slotIndex={0}
        canReorder={true}
        performersCatalog={catalog}
        statsMap={statsNoDrops}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
      />
    );

    expect(container.querySelector('.slot-stripe-confirmed')).toBeInTheDocument();
    expect(screen.queryByText('7×')).not.toBeInTheDocument();
    expect(screen.queryByTestId('drop-warning-badge')).not.toBeInTheDocument();
    expect(screen.getByText('10m')).toBeInTheDocument();

    const statsWithDrop = new Map<string, PerformerStats>([
      ['p-1', { performerId: 'p-1', bookedCount: 2, confirmedCount: 1, dropCount: 1, lastBookedDate: '2026-03-02T20:00:00Z' }],
    ]);

    rerender(
      <LineupSlotCell
        slotPerformersEntry={makeSlot({ booking_status: 'dropped', performance_time: '15m' })}
        slotIndex={0}
        canReorder={true}
        performersCatalog={catalog}
        statsMap={statsWithDrop}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
      />
    );

    expect(container.querySelector('.slot-stripe-dropped')).toBeInTheDocument();
    expect(screen.getByText('Claire Sundbye')).toHaveClass('slot-name-dropped');
    expect(screen.getByText('0m')).toBeInTheDocument();
    expect(screen.getByTestId('drop-warning-badge')).toHaveTextContent('1');
  });

  it('cycles booking status on status button click', async () => {
    const user = userEvent.setup();
    const onStatusChange = jest.fn();

    const { rerender } = render(
      <LineupSlotCell
        slotPerformersEntry={makeSlot({ booking_status: 'pending' })}
        slotIndex={0}
        canReorder={false}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={onStatusChange}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /Booking status: Unconfirmed/i }));
    expect(onStatusChange).toHaveBeenCalledWith('confirmed');

    rerender(
      <LineupSlotCell
        slotPerformersEntry={makeSlot({ booking_status: 'confirmed' })}
        slotIndex={0}
        canReorder={false}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={onStatusChange}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: /Booking status: Confirmed/i }));
    expect(onStatusChange).toHaveBeenCalledWith('dropped');

    rerender(
      <LineupSlotCell
        slotPerformersEntry={makeSlot({ booking_status: 'dropped' })}
        slotIndex={0}
        canReorder={false}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={onStatusChange}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: /Booking status: Dropped/i }));
    expect(onStatusChange).toHaveBeenCalledWith('pending');
  });

  it('normalizes valid stage time edits and reverts invalid/empty edits on blur without calling onTimeChange', async () => {
    const user = userEvent.setup();
    const onTimeChange = jest.fn();

    render(
      <LineupSlotCell
        slotPerformersEntry={makeSlot({ performance_time: '10m' })}
        slotIndex={0}
        canReorder={false}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={onTimeChange}
        onRemove={jest.fn()}
      />
    );

    // Valid bare integer -> '15m'
    await user.click(screen.getByRole('button', { name: /Stage time 10m/i }));
    const timeInput = screen.getByLabelText(/Edit stage time/i);
    await user.clear(timeInput);
    await user.type(timeInput, '15{Enter}');
    expect(onTimeChange).toHaveBeenCalledWith('15m');

    // Invalid empty blur -> reverts to '10m', no callback
    onTimeChange.mockClear();
    await user.click(screen.getByRole('button', { name: /Stage time 10m/i }));
    const timeInput2 = screen.getByLabelText(/Edit stage time/i);
    await user.clear(timeInput2);
    fireEvent.blur(timeInput2);
    expect(onTimeChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Stage time 10m/i })).toBeInTheDocument();

    // Invalid alphabetic blur -> reverts to '10m', no callback
    await user.click(screen.getByRole('button', { name: /Stage time 10m/i }));
    const timeInput3 = screen.getByLabelText(/Edit stage time/i);
    await user.clear(timeInput3);
    await user.type(timeInput3, 'abc');
    fireEvent.blur(timeInput3);
    expect(onTimeChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Stage time 10m/i })).toBeInTheDocument();
  });

  it('supports Alt+ArrowUp/Down reorder, remove button, contact log trigger, and + Add performer typeahead', async () => {
    const user = userEvent.setup();
    const onMoveUp = jest.fn();
    const onMoveDown = jest.fn();
    const onRemove = jest.fn();
    const onLogContact = jest.fn();

    const { rerender } = render(
      <LineupSlotCell
        slotPerformersEntry={makeSlot()}
        slotIndex={1}
        canReorder={true}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={onRemove}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        onLogConfirmationContact={onLogContact}
      />
    );

    const cell = screen.getByTestId('lineup-slot-cell-1');
    fireEvent.keyDown(cell, { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(cell, { key: 'ArrowDown', altKey: true });
    expect(onMoveUp).toHaveBeenCalledTimes(1);
    expect(onMoveDown).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Log confirmation sent/i }));
    expect(onLogContact).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Remove Claire Sundbye from lineup/i }));
    expect(onRemove).toHaveBeenCalledTimes(1);

    rerender(
      <LineupSlotCell
        slotPerformersEntry={null}
        isAddPrompt={true}
        slotIndex={2}
        canReorder={false}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('forwards multi-line paste from empty and occupied slots and closes editing mode', async () => {
    const user = userEvent.setup();
    const onMultiLinePaste = jest.fn();

    const { rerender } = render(
      <LineupSlotCell
        slotPerformersEntry={null}
        isAddPrompt={true}
        slotIndex={0}
        canReorder={false}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
        onMultiLinePaste={onMultiLinePaste}
      />
    );

    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    fireEvent.paste(screen.getByRole('combobox'), {
      clipboardData: { getData: () => 'Alice\nBob' },
    });
    expect(onMultiLinePaste).toHaveBeenCalledWith(['Alice', 'Bob']);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    onMultiLinePaste.mockClear();
    rerender(
      <LineupSlotCell
        slotPerformersEntry={makeSlot()}
        slotIndex={0}
        canReorder={false}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
        onMultiLinePaste={onMultiLinePaste}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Claire Sundbye' }));
    fireEvent.paste(screen.getByRole('combobox'), {
      clipboardData: { getData: () => 'Dana\nEli' },
    });
    expect(onMultiLinePaste).toHaveBeenCalledWith(['Dana', 'Eli']);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('respects readOnly mode and does not render per-cell booking copy button', () => {
    render(
      <LineupSlotCell
        slotPerformersEntry={makeSlot()}
        slotIndex={0}
        canReorder={true}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
        onLogConfirmationContact={jest.fn()}
        readOnly={true}
      />
    );

    expect(screen.getByRole('button', { name: /Booking status:/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Claire Sundbye' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Stage time 10m/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Remove Claire Sundbye/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Log confirmation sent/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /copy booking message/i })).not.toBeInTheDocument();
  });

  it('supports drop target events and is-drag-over class on empty slot cells unless readOnly', () => {
    const onDragOver = jest.fn();
    const onDragLeave = jest.fn();
    const onDrop = jest.fn();

    const { rerender } = render(
      <LineupSlotCell
        slotPerformersEntry={null}
        slotIndex={0}
        canReorder={true}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
        draggableProps={{
          draggable: false,
          isDragOver: true,
          onDragStart: jest.fn(),
          onDragOver,
          onDragLeave,
          onDrop,
          onDragEnd: jest.fn(),
        }}
      />
    );

    const emptyCell = screen.getByTestId('lineup-slot-cell-0');
    expect(emptyCell).toHaveClass('is-drag-over');

    fireEvent.dragOver(emptyCell);
    fireEvent.dragLeave(emptyCell);
    fireEvent.drop(emptyCell);

    expect(onDragOver).toHaveBeenCalledTimes(1);
    expect(onDragLeave).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledTimes(1);

    onDragOver.mockClear();
    onDragLeave.mockClear();
    onDrop.mockClear();

    rerender(
      <LineupSlotCell
        slotPerformersEntry={null}
        slotIndex={0}
        canReorder={true}
        performersCatalog={catalog}
        statsMap={new Map()}
        activePerformerIdsOnDate={new Set()}
        onSelectPerformer={jest.fn()}
        onStatusChange={jest.fn()}
        onTimeChange={jest.fn()}
        onRemove={jest.fn()}
        readOnly={true}
        draggableProps={{
          draggable: false,
          isDragOver: true,
          onDragStart: jest.fn(),
          onDragOver,
          onDragLeave,
          onDrop,
          onDragEnd: jest.fn(),
        }}
      />
    );

    expect(screen.getByTestId('lineup-slot-cell-0')).not.toHaveClass('is-drag-over');
    fireEvent.dragOver(screen.getByTestId('lineup-slot-cell-0'));
    fireEvent.dragLeave(screen.getByTestId('lineup-slot-cell-0'));
    fireEvent.drop(screen.getByTestId('lineup-slot-cell-0'));

    expect(onDragOver).not.toHaveBeenCalled();
    expect(onDragLeave).not.toHaveBeenCalled();
    expect(onDrop).not.toHaveBeenCalled();
  });
});
