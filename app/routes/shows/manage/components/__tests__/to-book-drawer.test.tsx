import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToBookDrawer } from '../to-book-drawer';
import type { ShowToBookPerformer } from '~/services/shows-service';
import type { PerformerProfile } from '~/services/performer-service';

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

const catalog: PerformerProfile[] = [
  makePerformer('p-1', 'Alice Comic'),
  makePerformer('p-2', 'Bob Laughs'),
];

const items: ShowToBookPerformer[] = [
  {
    id: 'tb-1',
    show_id: 'show-1',
    performer_id: 'p-1',
    position: 0,
    created_at: '2026-01-01T00:00:00Z',
    performer_profile: {
      id: 'p-1',
      stage_name: 'Alice Comic',
      specialties: [],
    },
  },
];

describe('ToBookDrawer', () => {
  it('renders nothing when open is false', () => {
    const { container } = render(
      <ToBookDrawer
        open={false}
        onToggle={jest.fn()}
        items={items}
        performersCatalog={catalog}
        statsMap={new Map()}
        onAddPerformer={jest.fn()}
        onRemoveItem={jest.fn()}
        onDragStartItem={jest.fn()}
        onDragEndItem={jest.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders header, count badge, typeahead, and items when open is true', async () => {
    const user = userEvent.setup();
    const onToggle = jest.fn();
    const onAddPerformer = jest.fn();
    const onRemoveItem = jest.fn();

    render(
      <ToBookDrawer
        open={true}
        onToggle={onToggle}
        items={items}
        performersCatalog={catalog}
        statsMap={new Map()}
        onAddPerformer={onAddPerformer}
        onRemoveItem={onRemoveItem}
        onDragStartItem={jest.fn()}
        onDragEndItem={jest.fn()}
      />
    );

    expect(screen.getByTestId('to-book-drawer')).toBeInTheDocument();
    expect(screen.getByText('To Book')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(within(screen.getByTestId('to-book-card-tb-1')).getByText('Alice Comic')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Collapse To Book drawer' }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Remove Alice Comic from To Book' }));
    expect(onRemoveItem).toHaveBeenCalledWith('tb-1');

    const input = screen.getByPlaceholderText('Add performer to book...');
    await user.type(input, 'Bob');
    const bobOption = await screen.findByText('Bob Laughs');
    await user.click(bobOption);
    expect(onAddPerformer).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'existing',
        performer: expect.objectContaining({ id: 'p-2', stageName: 'Bob Laughs' }),
      })
    );
  });

  it('hides typeahead and remove buttons and disables drag in readOnly mode', () => {
    render(
      <ToBookDrawer
        open={true}
        onToggle={jest.fn()}
        items={items}
        performersCatalog={catalog}
        statsMap={new Map()}
        readOnly={true}
        onAddPerformer={jest.fn()}
        onRemoveItem={jest.fn()}
        onDragStartItem={jest.fn()}
        onDragEndItem={jest.fn()}
      />
    );

    expect(screen.queryByPlaceholderText('Add performer to book...')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove Alice Comic/i })).not.toBeInTheDocument();
    const card = screen.getByTestId('to-book-card-tb-1');
    expect(card).toHaveAttribute('draggable', 'false');
  });

  it('fires onDragStartItem and onDragEndItem on drag events', () => {
    const onDragStartItem = jest.fn();
    const onDragEndItem = jest.fn();

    render(
      <ToBookDrawer
        open={true}
        onToggle={jest.fn()}
        items={items}
        performersCatalog={catalog}
        statsMap={new Map()}
        onAddPerformer={jest.fn()}
        onRemoveItem={jest.fn()}
        onDragStartItem={onDragStartItem}
        onDragEndItem={onDragEndItem}
      />
    );

    const card = screen.getByTestId('to-book-card-tb-1');
    expect(card).toHaveAttribute('draggable', 'true');

    fireEvent.dragStart(card);
    expect(onDragStartItem).toHaveBeenCalledWith(items[0], expect.any(Object));

    fireEvent.dragEnd(card);
    expect(onDragEndItem).toHaveBeenCalledTimes(1);
  });
});
