import React, { useMemo } from 'react';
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
}: ToBookDrawerProps) {
  const existingIds = useMemo(() => new Set(items.map((item) => item.performer_id)), [items]);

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
          items.map((item) => {
            const stageName = item.performer_profile?.stage_name || 'Unnamed Performer';
            return (
              <div
                key={item.id}
                className="to-book-card"
                data-testid={`to-book-card-${item.id}`}
                draggable={!readOnly}
                onDragStart={(e) => {
                  if (!readOnly) {
                    onDragStartItem(item, e);
                  }
                }}
                onDragEnd={() => {
                  if (!readOnly) {
                    onDragEndItem();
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
