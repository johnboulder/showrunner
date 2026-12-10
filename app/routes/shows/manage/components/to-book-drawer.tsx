import React, { useMemo, useState } from 'react';
import { Badge, Button } from 'react-bootstrap';
import { FaChevronLeft, FaGripVertical, FaTimes } from 'react-icons/fa';
import type { ShowToBookPerformer } from '~/services/shows-service';
import type { PerformerProfile } from '~/services/performer-service';
import type { PerformerStats } from '../utils/performer-stats';
import { PerformerTypeahead, type PerformerTypeaheadSelection } from './performer-typeahead';

export interface ToBookDrawerProps {
  open: boolean;
  onToggle: () => void;
  items: ShowToBookPerformer[];
  performersCatalog: PerformerProfile[];
  statsMap: Map<string, PerformerStats>;
  readOnly?: boolean;
  onAddPerformer: (selection: PerformerTypeaheadSelection) => void;
  onRemoveItem: (id: string) => void;
  onDragStartItem: (item: ShowToBookPerformer, e: React.DragEvent) => void;
  onDragEndItem: () => void;
  onReorderItems?: (fromIndex: number, toIndex: number) => void;
}

export function resolveTargetIndex(fromIndex: number, insertAt: number): number | null {
  if (insertAt === fromIndex || insertAt === fromIndex + 1) {
    return null;
  }
  return insertAt > fromIndex ? insertAt - 1 : insertAt;
}

export function getInsertionIndexForCard(cardEl: HTMLElement, idx: number, clientY: number): number {
  const rect = cardEl.getBoundingClientRect();
  const midpoint = rect.top + rect.height / 2;
  return clientY < midpoint ? idx : idx + 1;
}

export function getInsertionIndexForList(listEl: HTMLElement, clientY: number): number {
  const cards = listEl.querySelectorAll<HTMLElement>('.to-book-card');
  for (let i = 0; i < cards.length; i += 1) {
    const rect = cards[i].getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      return i;
    }
  }
  return cards.length;
}

export function ToBookDrawer({
  open,
  onToggle,
  items,
  performersCatalog,
  statsMap,
  readOnly = false,
  onAddPerformer,
  onRemoveItem,
  onDragStartItem,
  onDragEndItem,
  onReorderItems,
}: ToBookDrawerProps) {
  const existingIds = useMemo(() => new Set(items.map((item) => item.performer_id)), [items]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [insertionIndex, setInsertionIndex] = useState<number | null>(null);

  if (!open) {
    return null;
  }

  return (
    <aside
      className="to-book-drawer"
      aria-label="To Book drawer"
      data-testid="to-book-drawer"
    >
      <div className="to-book-drawer-header">
        <div className="d-flex align-items-center gap-2">
          <span className="fw-semibold small text-dark">To Book</span>
          <Badge bg="secondary">{items.length}</Badge>
        </div>
        <Button
          variant="link"
          size="sm"
          className="p-0 text-secondary"
          aria-label="Collapse To Book drawer"
          title="Collapse To Book drawer"
          onClick={onToggle}
        >
          <FaChevronLeft aria-hidden="true" />
        </Button>
      </div>

      {!readOnly && (
        <div className="p-2 border-bottom bg-white">
          <PerformerTypeahead
            performers={performersCatalog}
            statsMap={statsMap}
            activePerformerIdsOnDate={existingIds}
            placeholder="Add performer to book..."
            openOnFocus
            onSelect={onAddPerformer}
          />
        </div>
      )}

      <div
        className="to-book-drawer-list"
        onDragOver={(e) => {
          if (!readOnly && onReorderItems && draggedIndex !== null) {
            e.preventDefault();
            setInsertionIndex(getInsertionIndexForList(e.currentTarget, e.clientY));
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setInsertionIndex(null);
          }
        }}
        onDrop={(e) => {
          if (!readOnly && onReorderItems && draggedIndex !== null) {
            e.preventDefault();
            e.stopPropagation();
            const nextInsertion = insertionIndex ?? getInsertionIndexForList(e.currentTarget, e.clientY);
            const targetIndex = resolveTargetIndex(draggedIndex, nextInsertion);
            if (targetIndex !== null) {
              onReorderItems(draggedIndex, targetIndex);
            }
            setDraggedIndex(null);
            setInsertionIndex(null);
          }
        }}
      >
        {items.length === 0 ? (
          <div className="text-muted small text-center py-3 px-2">
            Add performers you want to book, then drag them onto any date.
          </div>
        ) : (
          items.map((item, idx) => {
            const stageName = item.performer_profile?.stage_name || 'Unnamed Performer';
            const isNoOpInsertion =
              draggedIndex !== null &&
              (insertionIndex === draggedIndex || insertionIndex === draggedIndex + 1);
            const showDropBefore = !isNoOpInsertion && insertionIndex === idx;
            const showDropAfter =
              !isNoOpInsertion && idx === items.length - 1 && insertionIndex === items.length;
            const isDragging = draggedIndex === idx;
            const cardClassName = [
              'to-book-card',
              isDragging ? 'to-book-card-dragging' : '',
              showDropBefore ? 'to-book-card-drop-before' : '',
              showDropAfter ? 'to-book-card-drop-after' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={item.id}
                className={cardClassName}
                data-testid={`to-book-card-${item.id}`}
                tabIndex={!readOnly && onReorderItems ? 0 : undefined}
                draggable={!readOnly}
                onDragStart={(e) => {
                  if (!readOnly) {
                    setDraggedIndex(idx);
                    setInsertionIndex(null);
                    onDragStartItem(item, e);
                  }
                }}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setInsertionIndex(null);
                  if (!readOnly) {
                    onDragEndItem();
                  }
                }}
                onDragOver={(e) => {
                  if (!readOnly && onReorderItems && draggedIndex !== null) {
                    e.preventDefault();
                    e.stopPropagation();
                    setInsertionIndex(getInsertionIndexForCard(e.currentTarget, idx, e.clientY));
                  }
                }}
                onDrop={(e) => {
                  if (!readOnly && onReorderItems && draggedIndex !== null) {
                    e.preventDefault();
                    e.stopPropagation();
                    const nextInsertion = getInsertionIndexForCard(e.currentTarget, idx, e.clientY);
                    const targetIndex = resolveTargetIndex(draggedIndex, nextInsertion);
                    if (targetIndex !== null) {
                      onReorderItems(draggedIndex, targetIndex);
                    }
                    setDraggedIndex(null);
                    setInsertionIndex(null);
                  }
                }}
                onKeyDown={(e) => {
                  if (!readOnly && onReorderItems && e.altKey) {
                    if (e.key === 'ArrowUp' && idx > 0) {
                      e.preventDefault();
                      onReorderItems(idx, idx - 1);
                    } else if (e.key === 'ArrowDown' && idx < items.length - 1) {
                      e.preventDefault();
                      onReorderItems(idx, idx + 1);
                    }
                  }
                }}
              >
                {!readOnly && (
                  <FaGripVertical className="text-muted flex-shrink-0" aria-hidden="true" />
                )}
                <span className="flex-grow-1 text-truncate" title={stageName}>
                  {stageName}
                </span>
                {!readOnly && (
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-muted"
                    aria-label={`Remove ${stageName} from To Book`}
                    title="Remove from To Book"
                    onClick={() => onRemoveItem(item.id)}
                  >
                    <FaTimes aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
