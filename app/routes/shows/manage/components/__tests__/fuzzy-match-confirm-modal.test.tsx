import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FuzzyMatchConfirmModal } from '../fuzzy-match-confirm-modal';
import type { PerformerProfile } from '~/services/performer-service';

const makePerf = (id: string, stageName: string): PerformerProfile => ({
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

describe('FuzzyMatchConfirmModal', () => {
  const existing = makePerf('p-1', 'John Doe');

  it('defaults to top existing match and allows toggling to create new', async () => {
    const user = userEvent.setup();
    const onConfirm = jest.fn();

    render(
      <FuzzyMatchConfirmModal
        open={true}
        items={[{ typedName: 'Jhon Doe', matches: [{ performer: existing, score: 0.85 }] }]}
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith([existing]);

    onConfirm.mockClear();
    await user.click(screen.getByLabelText(/Create new performer/i));
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith([null]);
  });

  it('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const onCancel = jest.fn();

    render(
      <FuzzyMatchConfirmModal
        open={true}
        items={[{ typedName: 'Jhon Doe', matches: [{ performer: existing, score: 0.85 }] }]}
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
