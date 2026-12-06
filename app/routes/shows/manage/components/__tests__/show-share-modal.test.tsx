import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShowShareModal } from '../show-share-modal';

describe('ShowShareModal', () => {
  const shares = [
    {
      id: 'sh-1',
      show_id: 'show-1',
      user_id: 'u-2',
      email: 'alice@example.com',
      role: 'editor' as const,
      created_at: '2026-01-01T00:00:00Z',
    },
  ];
  const shareableUsers = [
    { user_id: 'u-2', email: 'alice@example.com', org_role: 'member' },
    { user_id: 'u-3', email: 'bob@example.com', org_role: 'admin' },
  ];

  it('submits email and role to onShareByEmail and renders error on failure', async () => {
    const user = userEvent.setup();
    const onShareByEmail = jest.fn().mockRejectedValueOnce(new Error('No user found'));

    render(
      <ShowShareModal
        open={true}
        showTitle="Friday Showcase"
        shares={shares}
        shareableUsers={shareableUsers}
        onClose={jest.fn()}
        onShareByEmail={onShareByEmail}
        onUpdateRole={jest.fn()}
        onRemoveShare={jest.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /bob@example\.com/i }));
    await user.selectOptions(screen.getByLabelText('Collaborator role'), 'admin');
    await user.click(screen.getByRole('button', { name: 'Share' }));

    expect(onShareByEmail).toHaveBeenCalledWith('bob@example.com', 'admin');
    expect(await screen.findByRole('alert')).toHaveTextContent('No user found');
  });

  it('calls onUpdateRole and onRemoveShare for existing collaborators', async () => {
    const user = userEvent.setup();
    const onUpdateRole = jest.fn();
    const onRemoveShare = jest.fn();

    render(
      <ShowShareModal
        open={true}
        showTitle="Friday Showcase"
        shares={shares}
        shareableUsers={shareableUsers}
        onClose={jest.fn()}
        onShareByEmail={jest.fn()}
        onUpdateRole={onUpdateRole}
        onRemoveShare={onRemoveShare}
      />
    );

    await user.selectOptions(screen.getByLabelText('Role for alice@example.com'), 'viewer');
    await waitFor(() => expect(onUpdateRole).toHaveBeenCalledWith('sh-1', 'viewer'));

    await user.click(screen.getByRole('button', { name: 'Remove access for alice@example.com' }));
    expect(onRemoveShare).toHaveBeenCalledWith('sh-1');
  });
});
