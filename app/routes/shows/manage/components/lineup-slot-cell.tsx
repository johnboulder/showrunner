import React, { useState, useRef, useEffect } from 'react';
import {
  FaGripVertical,
  FaCheck,
  FaClock,
  FaBan,
  FaExclamationTriangle,
  FaTimes,
  FaEnvelope,
  FaCopy,
} from 'react-icons/fa';
import type { ShowInstancePerformer } from '~/services/shows-service';
import type { PerformerProfile } from '~/services/performer-service';
import type { PerformerContactSummary } from '~/services/contact-log-service';
import { DEFAULT_PERFORMANCE_TIME, normalizePerformanceTime } from '../utils/performance-time';
import {
  type PerformerStats,
  toUiBookingStatus,
  cycleDbBookingStatus,
} from '../utils/performer-stats';
import {
  PerformerTypeahead,
  type PerformerTypeaheadSelection,
} from './performer-typeahead';

export interface LineupSlotDraggableProps {
  draggable: boolean;
  onDragStart: React.DragEventHandler;
  onDragOver: React.DragEventHandler;
  onDragLeave: React.DragEventHandler;
  onDrop: React.DragEventHandler;
  onDragEnd: React.DragEventHandler;
  isDragOver?: boolean;
  isDragging?: boolean;
}

export interface LineupSlotCellProps {
  slotPerformersEntry: ShowInstancePerformer | null;
  isAddPrompt?: boolean;
  slotIndex: number;
  canReorder: boolean;
  performersCatalog: PerformerProfile[];
  statsMap: Map<string, PerformerStats>;
  activePerformerIdsOnDate: Set<string>;
  contactSummary?: PerformerContactSummary;
  onSelectPerformer: (selection: PerformerTypeaheadSelection) => void;
  onStatusChange: (nextStatus: 'pending' | 'confirmed' | 'dropped') => void;
  onTimeChange: (normalizedTime: string) => void;
  onRemove: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onLogConfirmationContact?: () => void;
  onMultiLinePaste?: (lines: string[]) => void;
  onCopyBookingMessage?: () => Promise<boolean | void> | boolean | void;
  readOnly?: boolean;
  draggableProps?: LineupSlotDraggableProps;
}

const STATUS_META = {
  confirmed: { label: 'Confirmed', stripeClass: 'slot-stripe-confirmed', Icon: FaCheck },
  unconfirmed: { label: 'Unconfirmed', stripeClass: 'slot-stripe-unconfirmed', Icon: FaClock },
  dropped: { label: 'Dropped', stripeClass: 'slot-stripe-dropped', Icon: FaBan },
} as const;

export function LineupSlotCell({
  slotPerformersEntry,
  isAddPrompt = false,
  slotIndex,
  canReorder,
  performersCatalog,
  statsMap,
  activePerformerIdsOnDate,
  contactSummary,
  onSelectPerformer,
  onStatusChange,
  onTimeChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  onLogConfirmationContact,
  onMultiLinePaste,
  onCopyBookingMessage,
  readOnly = false,
  draggableProps,
}: LineupSlotCellProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingTime, setIsEditingTime] = useState(false);
  const [copiedBooking, setCopiedBooking] = useState(false);
  const savedTime = slotPerformersEntry?.performance_time ?? DEFAULT_PERFORMANCE_TIME;
  const [draftTime, setDraftTime] = useState(savedTime);
  const timeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTime(savedTime);
  }, [savedTime]);

  useEffect(() => {
    if (isEditingTime && timeInputRef.current) {
      timeInputRef.current.focus();
      timeInputRef.current.select();
    }
  }, [isEditingTime]);

  const handleSelectPerformer = (selection: PerformerTypeaheadSelection) => {
    setIsEditingName(false);
    onSelectPerformer(selection);
  };

  const handleMultiLinePaste = onMultiLinePaste
    ? (lines: string[]) => {
        setIsEditingName(false);
        onMultiLinePaste(lines);
      }
    : undefined;

  if (!slotPerformersEntry) {
    if (isEditingName) {
      return (
        <div
          className="lineup-slot-cell lineup-slot-editing"
          data-testid={`lineup-slot-cell-${slotIndex}`}
        >
          <PerformerTypeahead
            performers={performersCatalog}
            statsMap={statsMap}
            activePerformerIdsOnDate={activePerformerIdsOnDate}
            autoFocus
            onSelect={handleSelectPerformer}
            onCancel={() => setIsEditingName(false)}
            onMultiLinePaste={handleMultiLinePaste}
          />
        </div>
      );
    }

    return (
      <div
        className="lineup-slot-cell lineup-slot-empty"
        data-testid={`lineup-slot-cell-${slotIndex}`}
      >
        <button
          type="button"
          className="slot-empty-trigger"
          disabled={readOnly}
          onClick={() => !readOnly && setIsEditingName(true)}
          aria-label={isAddPrompt ? '+ Add performer' : `Add performer at slot ${slotIndex + 1}`}
        >
          {isAddPrompt && !readOnly ? '+ Add performer' : ''}
        </button>
      </div>
    );
  }

  const stageName = slotPerformersEntry.performer_profile?.stage_name || 'Unnamed Performer';
  const uiStatus = toUiBookingStatus(slotPerformersEntry.booking_status);
  const isDropped = uiStatus === 'dropped';
  const { label: statusLabel, stripeClass, Icon: StatusIcon } = STATUS_META[uiStatus];
  const stats = statsMap.get(slotPerformersEntry.performer_id);
  const bookedCount = stats?.bookedCount ?? 0;
  const dropCount = stats?.dropCount ?? 0;

  const commitTime = () => {
    setIsEditingTime(false);
    const normalized = normalizePerformanceTime(draftTime);
    if (!normalized) {
      setDraftTime(savedTime);
      return;
    }
    setDraftTime(normalized);
    if (normalized !== savedTime) {
      onTimeChange(normalized);
    }
  };

  const handleTimeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitTime();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setDraftTime(savedTime);
      setIsEditingTime(false);
    }
  };

  const handleCellKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey && e.key === 'ArrowUp' && onMoveUp) {
      e.preventDefault();
      onMoveUp();
    } else if (e.altKey && e.key === 'ArrowDown' && onMoveDown) {
      e.preventDefault();
      onMoveDown();
    }
  };

  const contactTooltip = contactSummary?.last_contacted_at
    ? `Contacted via ${contactSummary.last_contact_type} on ${new Date(contactSummary.last_contacted_at).toLocaleDateString()} — click to log confirmation`
    : 'Log confirmation sent';

  const dragClasses = [
    draggableProps?.isDragOver ? 'is-drag-over' : '',
    draggableProps?.isDragging ? 'is-dragging' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={`lineup-slot-cell ${stripeClass}${dragClasses ? ` ${dragClasses}` : ''}`}
      data-testid={`lineup-slot-cell-${slotIndex}`}
      tabIndex={0}
      onKeyDown={handleCellKeyDown}
      draggable={Boolean(!readOnly && canReorder && !isEditingName && !isEditingTime && draggableProps?.draggable)}
      onDragStart={readOnly ? undefined : draggableProps?.onDragStart}
      onDragOver={readOnly ? undefined : draggableProps?.onDragOver}
      onDragLeave={readOnly ? undefined : draggableProps?.onDragLeave}
      onDrop={readOnly ? undefined : draggableProps?.onDrop}
      onDragEnd={readOnly ? undefined : draggableProps?.onDragEnd}
    >
      {!readOnly && canReorder && !isEditingName && (
        <span className="slot-grip" title="Drag to reorder (or Alt+Up/Down)" aria-hidden="true">
          <FaGripVertical />
        </span>
      )}

      <button
        type="button"
        className={`slot-status-btn slot-status-${uiStatus}`}
        aria-label={`Booking status: ${statusLabel}. Click to cycle status`}
        title={`Status: ${statusLabel}${readOnly ? '' : ' (click to cycle)'}`}
        disabled={readOnly}
        onClick={() => !readOnly && onStatusChange(cycleDbBookingStatus(slotPerformersEntry.booking_status))}
      >
        <StatusIcon aria-hidden="true" />
      </button>

      {isEditingName ? (
        <div className="flex-grow-1 min-w-0">
          <PerformerTypeahead
            performers={performersCatalog}
            statsMap={statsMap}
            activePerformerIdsOnDate={activePerformerIdsOnDate}
            initialValue={stageName}
            autoFocus
            onSelect={handleSelectPerformer}
            onCancel={() => setIsEditingName(false)}
            onMultiLinePaste={handleMultiLinePaste}
          />
        </div>
      ) : (
        <button
          type="button"
          className={`slot-name-btn${isDropped ? ' slot-name-dropped' : ''}`}
          title={stageName}
          disabled={readOnly}
          onClick={() => !readOnly && setIsEditingName(true)}
        >
          {stageName}
        </button>
      )}

      {!isEditingName && (
        <div className="slot-meta-group">
          {dropCount > 0 && (
            <span
              className="slot-stat-micro slot-stat-warn"
              data-testid="drop-warning-badge"
              title={`${dropCount} drop${dropCount === 1 ? '' : 's'} recorded`}
            >
              {dropCount}
              <FaExclamationTriangle className="ms-1" aria-hidden="true" />
            </span>
          )}

          {isEditingTime ? (
            <input
              ref={timeInputRef}
              type="text"
              className="slot-time-input"
              aria-label={`Edit stage time for ${stageName}`}
              value={draftTime}
              onChange={(e) => setDraftTime(e.target.value)}
              onBlur={commitTime}
              onKeyDown={handleTimeKeyDown}
            />
          ) : (
            <button
              type="button"
              className={`slot-time-pill${isDropped ? ' slot-time-dropped' : ''}`}
              aria-label={`Stage time ${isDropped ? '0m' : savedTime} for ${stageName}`}
              title={isDropped ? 'Dropped (0m counted toward runtime)' : readOnly ? 'Stage time' : 'Click to edit stage time'}
              disabled={isDropped || readOnly}
              onClick={() => !readOnly && setIsEditingTime(true)}
            >
              {isDropped ? '0m' : savedTime}
            </button>
          )}

          {onCopyBookingMessage && (
            <button
              type="button"
              className={`slot-action-btn${copiedBooking ? ' text-success' : ''}`}
              aria-label={`Copy booking message for ${stageName}`}
              title="Copy booking message"
              onClick={async () => {
                const res = await onCopyBookingMessage();
                if (res !== false) {
                  setCopiedBooking(true);
                  setTimeout(() => setCopiedBooking(false), 2000);
                }
              }}
            >
              {copiedBooking ? <FaCheck aria-hidden="true" /> : <FaCopy aria-hidden="true" />}
            </button>
          )}

          {!readOnly && onLogConfirmationContact && (
            <button
              type="button"
              className={`slot-action-btn${contactSummary ? ' is-contacted' : ''}`}
              aria-label={contactTooltip}
              title={contactTooltip}
              onClick={onLogConfirmationContact}
            >
              <FaEnvelope aria-hidden="true" />
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              className="slot-action-btn slot-remove-btn"
              aria-label={`Remove ${stageName} from lineup`}
              title="Remove from lineup (does not record a drop)"
              onClick={onRemove}
            >
              <FaTimes aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
