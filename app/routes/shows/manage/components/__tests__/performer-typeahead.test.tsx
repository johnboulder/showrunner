import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PerformerTypeahead } from '../performer-typeahead';
import type { PerformerProfile } from '~/services/performer-service';
import type { PerformerStats } from '../../utils/performer-stats';

const makePerformer = (id: string, stageName: string): PerformerProfile => ({
  id,
  userId: null,
  stageName,
  specialties: [],
  experienceLevel: 'beginner',
  currency: 'USD',
  availabilityStatus: 'available',
  location: {},
  socialLinks: {},
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
});

describe('PerformerTypeahead', () => {
  const performers: PerformerProfile[] = [
    makePerformer('p-claire-p', 'Claire Piotrowski'),
    makePerformer('p-claire-s', 'Claire Sundbye'),
    makePerformer('p-mcclaire', 'Sam McClaire'),
    makePerformer('p-newbie', 'Zero History'),
  ];

  const statsMap = new Map<string, PerformerStats>([
    [
      'p-claire-s',
      {
        performerId: 'p-claire-s',
        bookedCount: 6,
        confirmedCount: 6,
        dropCount: 0,
        lastBookedDate: '2026-10-05T20:00:00Z',
      },
    ],
    [
      'p-claire-p',
      {
        performerId: 'p-claire-p',
        bookedCount: 1,
        confirmedCount: 1,
        dropCount: 2,
        lastBookedDate: '2026-01-06T20:00:00Z',
      },
    ],
    [
      'p-mcclaire',
      {
        performerId: 'p-mcclaire',
        bookedCount: 9,
        confirmedCount: 9,
        dropCount: 0,
        lastBookedDate: '2026-09-01T20:00:00Z',
      },
    ],
  ]);

  it('filters case-insensitively, ranks prefix ahead of substring then by bookedCount desc, and renders stats', async () => {
    const user = userEvent.setup();
    render(
      <PerformerTypeahead
        performers={performers}
        statsMap={statsMap}
        activePerformerIdsOnDate={new Set()}
        autoFocus
        onSelect={jest.fn()}
        onCancel={jest.fn()}
      />
    );

    const input = screen.getByRole('combobox');
    await user.type(input, 'claire');

    const options = screen.getAllByRole('option');
    // Prefix matches ranked by bookedCount desc: Claire Sundbye (6) -> Claire Piotrowski (1) -> substring Sam McClaire (9) -> + Add "claire"
    expect(options[0]).toHaveTextContent('Claire Sundbye');
    expect(options[0]).toHaveTextContent(/Booked 6× · 0 drops · Last:/);
    expect(options[1]).toHaveTextContent('Claire Piotrowski');
    expect(options[1]).toHaveTextContent(/Booked 1× · 2 drops · Last:/);
    expect(options[2]).toHaveTextContent('Sam McClaire');

    await user.clear(input);
    await user.type(input, 'Zero');
    expect(screen.getByRole('option', { name: /Zero History/i })).toHaveTextContent('No bookings yet');
  });

  it('supports ArrowDown/ArrowUp + Enter selection and Escape cancel', async () => {
    const user = userEvent.setup();
    const onSelect = jest.fn();
    const onCancel = jest.fn();

    render(
      <PerformerTypeahead
        performers={performers}
        statsMap={statsMap}
        activePerformerIdsOnDate={new Set()}
        autoFocus
        onSelect={onSelect}
        onCancel={onCancel}
      />
    );

    const input = screen.getByRole('combobox');
    await user.type(input, 'claire');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(onSelect).toHaveBeenCalledWith({
      type: 'existing',
      performer: performers[0], // Claire Piotrowski is index 1 after Claire Sundbye
    });

    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows + Add option for brand-new names and selects new performer on Enter or click', async () => {
    const user = userEvent.setup();
    const onSelect = jest.fn();

    render(
      <PerformerTypeahead
        performers={performers}
        statsMap={statsMap}
        activePerformerIdsOnDate={new Set()}
        autoFocus
        onSelect={onSelect}
        onCancel={jest.fn()}
      />
    );

    const input = screen.getByRole('combobox');
    await user.type(input, 'New Comic');

    const addOption = screen.getByRole('option', { name: /Add "New Comic"/i });
    expect(addOption).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith({ type: 'new', stageName: 'New Comic' });
  });

  it('resolves case/whitespace variants to existing profile, suppresses + Add, and blocks already-active duplicates on date', async () => {
    const user = userEvent.setup();
    const onSelect = jest.fn();

    const { rerender } = render(
      <PerformerTypeahead
        performers={performers}
        statsMap={statsMap}
        activePerformerIdsOnDate={new Set()}
        autoFocus
        onSelect={onSelect}
        onCancel={jest.fn()}
      />
    );

    const input = screen.getByRole('combobox');
    await user.type(input, '  claire sundbye ');

    expect(screen.queryByText(/Add "/i)).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith({
      type: 'existing',
      performer: performers[1],
    });

    onSelect.mockClear();
    rerender(
      <PerformerTypeahead
        performers={performers}
        statsMap={statsMap}
        activePerformerIdsOnDate={new Set(['p-claire-s'])}
        autoFocus
        onSelect={onSelect}
        onCancel={jest.fn()}
      />
    );

    const option = screen.getByRole('option', { name: /Claire Sundbye/i });
    expect(option).toHaveAttribute('aria-disabled', 'true');
    expect(option).toHaveTextContent('Already on this date');

    await user.click(option);
    await user.keyboard('{Enter}');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('intercepts multi-line paste with >1 non-empty lines and ignores single-line paste', () => {
    const onMultiLinePaste = jest.fn();
    render(
      <PerformerTypeahead
        performers={performers}
        statsMap={statsMap}
        activePerformerIdsOnDate={new Set()}
        autoFocus
        onSelect={jest.fn()}
        onCancel={jest.fn()}
        onMultiLinePaste={onMultiLinePaste}
      />
    );

    const input = screen.getByRole('combobox');

    // Single-line paste
    fireEvent.paste(input, {
      clipboardData: { getData: () => 'Alice' },
    });
    expect(onMultiLinePaste).not.toHaveBeenCalled();

    // Multi-line with only 1 non-empty line
    fireEvent.paste(input, {
      clipboardData: { getData: () => 'Alice\n\n' },
    });
    expect(onMultiLinePaste).not.toHaveBeenCalled();

    // Multi-line with LF and blank lines
    fireEvent.paste(input, {
      clipboardData: { getData: () => 'Alice\n\nBob\n  Charlie  \n' },
    });
    expect(onMultiLinePaste).toHaveBeenCalledWith(['Alice', 'Bob', 'Charlie']);

    // Multi-line with CRLF
    onMultiLinePaste.mockClear();
    fireEvent.paste(input, {
      clipboardData: { getData: () => 'Alice\r\nBob\r\n' },
    });
    expect(onMultiLinePaste).toHaveBeenCalledWith(['Alice', 'Bob']);
  });
});
