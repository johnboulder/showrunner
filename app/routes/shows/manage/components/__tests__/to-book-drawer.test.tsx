import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  ToBookDrawer,
  resolveTargetIndex,
  getInsertionIndexForCard,
  getInsertionIndexForList,
} from '../to-book-drawer';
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
    const fourItems: ShowToBookPerformer[] = [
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
      {
        id: 'tb-3',
        show_id: 'show-1',
        performer_id: 'p-3',
        position: 2,
        created_at: '2026-01-01T00:02:00Z',
        performer_profile: {
          id: 'p-3',
          stage_name: 'Carol Jokes',
          specialties: [],
        },
      },
      {
        id: 'tb-4',
        show_id: 'show-1',
        performer_id: 'p-4',
        position: 3,
        created_at: '2026-01-01T00:03:00Z',
        performer_profile: {
          id: 'p-4',
          stage_name: 'Dave Bits',
          specialties: [],
        },
      },
    ];

    const mockCardRects = (cards: HTMLElement[]) => {
      cards.forEach((card, i) => {
        card.getBoundingClientRect = () => ({
          top: i * 40,
          height: 34,
          bottom: i * 40 + 34,
          left: 0,
          right: 200,
          width: 200,
          x: 0,
          y: i * 40,
          toJSON: () => {},
        });
      });
    };

    const dispatchDrag = (el: HTMLElement, type: 'dragover' | 'drop', clientY: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clientY', { value: clientY });
      fireEvent(el, event);
    };

    it('does not render Move Up/Down arrow buttons', () => {
      render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={jest.fn()}
        />
      );

      expect(screen.queryByRole('button', { name: /^Move /i })).not.toBeInTheDocument();
    });

    it('supports Alt+ArrowDown and Alt+ArrowUp keyboard reordering', () => {
      const onReorderItems = jest.fn();

      render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems.slice(0, 2)}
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

    it('places downward drag onto top half of target card above target', () => {
      const onReorderItems = jest.fn();
      const { container } = render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      const cards = Array.from(container.querySelectorAll<HTMLElement>('.to-book-card'));
      mockCardRects(cards);

      fireEvent.dragStart(cards[0]);
      dispatchDrag(cards[2], 'dragover', 85);

      expect(cards[0]).toHaveClass('to-book-card-dragging');
      expect(cards[2]).toHaveClass('to-book-card-drop-before');

      dispatchDrag(cards[2], 'drop', 85);
      expect(onReorderItems).toHaveBeenCalledWith(0, 1);
    });

    it('places downward drag onto bottom half of middle and last cards below target', () => {
      const onReorderItems = jest.fn();
      const { container } = render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      const cards = Array.from(container.querySelectorAll<HTMLElement>('.to-book-card'));
      mockCardRects(cards);

      fireEvent.dragStart(cards[0]);
      dispatchDrag(cards[2], 'dragover', 105);
      expect(cards[3]).toHaveClass('to-book-card-drop-before');

      dispatchDrag(cards[2], 'drop', 105);
      expect(onReorderItems).toHaveBeenCalledWith(0, 2);

      fireEvent.dragStart(cards[0]);
      dispatchDrag(cards[3], 'dragover', 145);
      expect(cards[3]).toHaveClass('to-book-card-drop-after');

      dispatchDrag(cards[3], 'drop', 145);
      expect(onReorderItems).toHaveBeenCalledWith(0, 3);
    });

    it('places upward drag onto top half and bottom half consistently', () => {
      const onReorderItems = jest.fn();
      const { container } = render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      const cards = Array.from(container.querySelectorAll<HTMLElement>('.to-book-card'));
      mockCardRects(cards);

      fireEvent.dragStart(cards[2]);
      dispatchDrag(cards[0], 'dragover', 5);
      expect(cards[0]).toHaveClass('to-book-card-drop-before');

      dispatchDrag(cards[0], 'drop', 5);
      expect(onReorderItems).toHaveBeenCalledWith(2, 0);

      fireEvent.dragStart(cards[2]);
      dispatchDrag(cards[0], 'dragover', 25);
      expect(cards[1]).toHaveClass('to-book-card-drop-before');

      dispatchDrag(cards[0], 'drop', 25);
      expect(onReorderItems).toHaveBeenCalledWith(2, 1);
    });

    it('suppresses drop indicators and skips onReorderItems for no-op drops', () => {
      const onReorderItems = jest.fn();
      const { container } = render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      const cards = Array.from(container.querySelectorAll<HTMLElement>('.to-book-card'));
      mockCardRects(cards);

      fireEvent.dragStart(cards[1]);
      dispatchDrag(cards[0], 'dragover', 25);
      cards.forEach((c) => {
        expect(c).not.toHaveClass('to-book-card-drop-before');
        expect(c).not.toHaveClass('to-book-card-drop-after');
      });
      dispatchDrag(cards[0], 'drop', 25);

      fireEvent.dragStart(cards[1]);
      dispatchDrag(cards[2], 'dragover', 85);
      cards.forEach((c) => {
        expect(c).not.toHaveClass('to-book-card-drop-before');
        expect(c).not.toHaveClass('to-book-card-drop-after');
      });
      dispatchDrag(cards[2], 'drop', 85);

      expect(onReorderItems).not.toHaveBeenCalled();
    });

    it('handles list container gap dragOver, dragLeave, and drop', () => {
      const onReorderItems = jest.fn();
      const { container } = render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={onReorderItems}
        />
      );

      const list = container.querySelector<HTMLElement>('.to-book-drawer-list')!;
      const cards = Array.from(container.querySelectorAll<HTMLElement>('.to-book-card'));
      mockCardRects(cards);

      fireEvent.dragStart(cards[2]);
      dispatchDrag(list, 'dragover', 37);
      expect(cards[1]).toHaveClass('to-book-card-drop-before');

      fireEvent.dragLeave(list, { relatedTarget: document.body });
      expect(cards[1]).not.toHaveClass('to-book-card-drop-before');

      dispatchDrag(list, 'dragover', 37);
      expect(cards[1]).toHaveClass('to-book-card-drop-before');
      dispatchDrag(list, 'drop', 37);
      expect(onReorderItems).toHaveBeenCalledWith(2, 1);
    });

    it('clears dragging and drop indicator classes on dragEnd', () => {
      const { container } = render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems}
          performersCatalog={catalog}
          statsMap={new Map()}
          onAddPerformer={jest.fn()}
          onRemoveItem={jest.fn()}
          onDragStartItem={jest.fn()}
          onDragEndItem={jest.fn()}
          onReorderItems={jest.fn()}
        />
      );

      const cards = Array.from(container.querySelectorAll<HTMLElement>('.to-book-card'));
      mockCardRects(cards);

      fireEvent.dragStart(cards[0]);
      dispatchDrag(cards[2], 'dragover', 85);
      expect(cards[0]).toHaveClass('to-book-card-dragging');
      expect(cards[2]).toHaveClass('to-book-card-drop-before');

      fireEvent.dragEnd(cards[0]);
      expect(cards[0]).not.toHaveClass('to-book-card-dragging');
      expect(cards[2]).not.toHaveClass('to-book-card-drop-before');
    });

    it('ignores keyboard and drag reorder in readOnly mode', () => {
      const onReorderItems = jest.fn();
      const { container } = render(
        <ToBookDrawer
          open={true}
          onToggle={jest.fn()}
          items={fourItems.slice(0, 2)}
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

      const cards = Array.from(container.querySelectorAll<HTMLElement>('.to-book-card'));
      mockCardRects(cards);

      expect(screen.queryByRole('button', { name: /^Move /i })).not.toBeInTheDocument();
      fireEvent.keyDown(cards[0], { key: 'ArrowDown', altKey: true });
      fireEvent.dragStart(cards[0]);
      dispatchDrag(cards[1], 'dragover', 65);
      dispatchDrag(cards[1], 'drop', 65);

      expect(cards[0]).not.toHaveClass('to-book-card-dragging');
      expect(cards[1]).not.toHaveClass('to-book-card-drop-after');
      expect(onReorderItems).not.toHaveBeenCalled();
    });
  });

  describe('ToBookDrawer DnD helpers', () => {
    it('resolveTargetIndex returns null for no-op insertions and converts directional indices', () => {
      expect(resolveTargetIndex(1, 1)).toBeNull();
      expect(resolveTargetIndex(1, 2)).toBeNull();
      expect(resolveTargetIndex(0, 2)).toBe(1);
      expect(resolveTargetIndex(0, 3)).toBe(2);
      expect(resolveTargetIndex(2, 0)).toBe(0);
      expect(resolveTargetIndex(2, 1)).toBe(1);
    });

    it('getInsertionIndexForCard returns idx for top half and idx + 1 for bottom half', () => {
      const card = document.createElement('div');
      card.getBoundingClientRect = () => ({
        top: 40,
        height: 34,
        bottom: 74,
        left: 0,
        right: 200,
        width: 200,
        x: 0,
        y: 40,
        toJSON: () => {},
      });

      // midpoint = 40 + 34 / 2 = 57
      expect(getInsertionIndexForCard(card, 1, 56)).toBe(1);
      expect(getInsertionIndexForCard(card, 1, 57)).toBe(2);
      expect(getInsertionIndexForCard(card, 1, 70)).toBe(2);
    });

    it('getInsertionIndexForList resolves gaps, cards, and below-last-card positions', () => {
      const list = document.createElement('div');
      [0, 1, 2].forEach((i) => {
        const card = document.createElement('div');
        card.className = 'to-book-card';
        card.getBoundingClientRect = () => ({
          top: i * 40,
          height: 34,
          bottom: i * 40 + 34,
          left: 0,
          right: 200,
          width: 200,
          x: 0,
          y: i * 40,
          toJSON: () => {},
        });
        list.appendChild(card);
      });

      expect(getInsertionIndexForList(list, 10)).toBe(0);  // top half of card 0 (mid=17)
      expect(getInsertionIndexForList(list, 37)).toBe(1);  // 6px gap between card 0 (bottom=34) and card 1 (top=40, mid=57)
      expect(getInsertionIndexForList(list, 77)).toBe(2);  // 6px gap between card 1 and card 2 (mid=97)
      expect(getInsertionIndexForList(list, 120)).toBe(3); // below last card
    });
  });
});
