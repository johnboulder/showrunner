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

  describe('Reordering', () => {
    const twoItems: ShowToBookPerformer[] = [
      items[0],
      {
        id: 'tb-2',
        show_id: 'show-1',
        performer_id: 'p-2',
        position: 1,
        created_at: '2026-01-01T00:01:00Z',
        performer_profile: {
          id: 'p-2',
          stage_name: 'Bob Laughs',
          specialties: [],
        },
      },
    ];

    it('renders Move Up/Down buttons with boundary disabled states and calls onReorderItems', async () => {
      const user = userEvent.setup();
      const onReorderItems = jest.fn();

      render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={twoItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      const moveAliceUp = screen.getByRole('button', { name: 'Move Alice Comic up' });
      const moveAliceDown = screen.getByRole('button', { name: 'Move Alice Comic down' });
      const moveBobUp = screen.getByRole('button', { name: 'Move Bob Laughs up' });
      const moveBobDown = screen.getByRole('button', { name: 'Move Bob Laughs down' });

      expect(moveAliceUp).toBeDisabled();
      expect(moveAliceDown).toBeEnabled();
      expect(moveBobUp).toBeEnabled();
      expect(moveBobDown).toBeDisabled();

      await user.click(moveAliceDown);
      expect(onReorderItems).toHaveBeenCalledWith(0, 1);

      await user.click(moveBobUp);
      expect(onReorderItems).toHaveBeenCalledWith(1, 0);
    });

    it('supports Alt+ArrowDown and Alt+ArrowUp keyboard reordering', () => {
      const onReorderItems = jest.fn();

      render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={twoItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      fireEvent.keyDown(screen.getByTestId('to-book-card-tb-1'), { key: 'ArrowDown', altKey: true });
      expect(onReorderItems).toHaveBeenCalledWith(0, 1);

      fireEvent.keyDown(screen.getByTestId('to-book-card-tb-2'), { key: 'ArrowUp', altKey: true });
      expect(onReorderItems).toHaveBeenCalledWith(1, 0);
    });

    it('supports intra-list drag and drop reordering', () => {
      const onReorderItems = jest.fn();

      render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={twoItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      const card0 = screen.getByTestId('to-book-card-tb-1');
      const card1 = screen.getByTestId('to-book-card-tb-2');

      fireEvent.dragStart(card0);
      fireEvent.dragOver(card1);
      fireEvent.drop(card1);

      expect(onReorderItems).toHaveBeenCalledWith(0, 1);
    });

    it('hides Move Up/Down buttons and ignores keyboard/drag reorder in readOnly mode', () => {
      const onReorderItems = jest.fn();

      render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={twoItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          readOnly={true}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      expect(screen.queryByRole('button', { name: /Move Alice Comic/i })).not.toBeInTheDocument();
      fireEvent.keyDown(screen.getByTestId('to-book-card-tb-1'), { key: 'ArrowDown', altKey: true });
      fireEvent.dragStart(screen.getByTestId('to-book-card-tb-1'));
      fireEvent.drop(screen.getByTestId('to-book-card-tb-2'));
      expect(onReorderItems).not.toHaveBeenCalled();
    });
  });
});
