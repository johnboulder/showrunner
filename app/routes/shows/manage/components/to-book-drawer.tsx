import React, { useMemo, useState } from 'react';
import { Badge, Button } from 'react-bootstrap';
import { FaArrowDown, FaArrowUp, FaChevronLeft, FaGripVertical, FaTimes } from 'react-icons/fa';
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
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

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

      <div className="to-book-drawer-list">
        {items.length === 0 ? (
          <div className="text-muted small text-center py-3 px-2">
            Add performers you want to book, then drag them onto any date.
          </div>
        ) : (
          items.map((item, idx) => {
            const stageName = item.performer_profile?.stage_name || 'Unnamed Performer';
            const isDropTarget = dragOverIndex === idx && draggedIndex !== idx;
            return (
              <div
                key={item.id}
                className={`to-book-card${isDropTarget ? ' to-book-card-drop-target' : ''}`}
                data-testid={`to-book-card-${item.id}`}
                tabIndex={!readOnly && onReorderItems ? 0 : undefined}
                draggable={!readOnly}
                onDragStart={(e) => {
                  if (!readOnly) {
                    setDraggedIndex(idx);
                    onDragStartItem(item, e);
                  }
                }}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                  if (!readOnly) {
                    onDragEndItem();
                  }
                }}
                onDragOver={(e) => {
                  if (!readOnly && onReorderItems && draggedIndex !== null) {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverIndex(idx);
                  }
                }}
                onDrop={(e) => {
                  if (!readOnly && onReorderItems && draggedIndex !== null) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (draggedIndex !== idx) {
                      onReorderItems(draggedIndex, idx);
                    }
                    setDraggedIndex(null);
                    setDragOverIndex(null);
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
                {!readOnly && onReorderItems && (
                  <div className="d-flex align-items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-muted"
                      aria-label={`Move ${stageName} up`}
                      title="Move up (Alt+Up)"
                      disabled={idx === 0}
                      onClick={() => onReorderItems(idx, idx - 1)}
                    >
                      <FaArrowUp aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-muted"
                      aria-label={`Move ${stageName} down`}
                      title="Move down (Alt+Down)"
                      disabled={idx === items.length - 1}
                      onClick={() => onReorderItems(idx, idx + 1)}
                    >
                      <FaArrowDown aria-hidden="true" />
                    </button>
                  </div>
                )}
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
