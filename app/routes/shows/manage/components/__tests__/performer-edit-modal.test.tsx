import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PerformerEditModal } from '../performer-edit-modal';
import type { PerformerProfile } from '~/services/performer-service';

const samplePerformer: PerformerProfile = {
  id: 'p-1',
  userId: null,
  stageName: 'John Doe',
  bio: 'Original bio',
  specialties: ['Standup', 'Improv'],
  experienceLevel: 'intermediate',
  currency: 'USD',
  availabilityStatus: 'available',
  contactEmail: 'john@example.com',
  contactPhone: '555-1234',
  location: {},
  socialLinks: { instagram: '@johndoe' },
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

describe('PerformerEditModal', () => {
  it('validates non-empty stageName and submits parsed updates', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(
      <PerformerEditModal
        open={true}
        performer={samplePerformer}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );

    const nameInput = screen.getByLabelText('Stage Name *');
    expect(nameInput).toHaveValue('John Doe');

    await user.clear(nameInput);
    await user.click(screen.getByRole('button', { name: 'Save Performer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Stage name is required.');
    expect(onSave).not.toHaveBeenCalled();

    await user.type(nameInput, 'Johnny Doe');
    const specInput = screen.getByLabelText('Specialties (comma-separated)');
    await user.clear(specInput);
    await user.type(specInput, 'Standup, Crowd Work');
    await user.click(screen.getByRole('button', { name: 'Save Performer' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        'p-1',
        expect.objectContaining({
          stageName: 'Johnny Doe',
          specialties: ['Standup', 'Crowd Work'],
          socialLinks: { instagram: '@johndoe' },
        })
      );
    });
  });
});
