import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
  FaPlus,
  FaTrash,
  FaUsers,
  FaChevronDown,
  FaChevronRight,
  FaArrowUp,
  FaTimes,
  FaCheckCircle,
  FaExclamationCircle,
  FaArchive,
  FaCog,
  FaCommentDots,
  FaTicketAlt,
  FaEdit,
  FaCheck,
  FaCopy,
  FaShareAlt,
  FaPaperPlane,
  FaListUl,
  FaListOl,
} from 'react-icons/fa';
import {
  getShowPermissions,
  type Show,
  type ShowInstance,
  type ShowInstancePerformer,
  type ShowPermissions,
  type ShowToBookPerformer,
} from '~/services/shows-service';
import type { PerformerProfile } from '~/services/performer-service';
import type { PerformerContactSummary } from '~/services/contact-log-service';
import { type PerformerStats, isDroppedStatus } from '../utils/performer-stats';
import {
  DEFAULT_PERFORMANCE_TIME,
  parsePerformanceTime,
  formatTotalRuntime,
} from '../utils/performance-time';
import { renderGroupChatMessage, renderBookingMessage } from '../utils/message-template';
import { formatRunOrder } from '../utils/run-order';
import { parseInlineShowDate } from '../utils/date-parser';
import { LineupSlotCell } from './lineup-slot-cell';
import { ToBookDrawer } from './to-book-drawer';
import {
  PerformerTypeahead,
  type PerformerTypeaheadSelection,
} from './performer-typeahead';

export interface ScheduleSheetProps {
  currentShow: Show;
  allShows: Show[];
  instances: ShowInstance[];
  instancePerformers: Record<string, ShowInstancePerformer[]>;
  performersCatalog: PerformerProfile[];
  statsMap: Map<string, PerformerStats>;
  contactSummaries: Record<string, PerformerContactSummary[]>;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  onSwitchShow: (showId: string) => void;
  onOpenCreateShow: () => void;
  onArchiveShow?: () => void;
  onOpenSettings?: () => void;
  onOpenShareModal?: () => void;
  onEditTicketLink?: (instance: ShowInstance) => void;
  onCopyError?: (message: string) => void;
  onOpenCreateInstance: () => void;
  onCreateInlineInstance?: (isoDate: string, performerLines?: string[]) => Promise<void> | void;
  onDuplicateInstance?: (instanceId: string) => void;
  onUpdateInstanceDate?: (instanceId: string, newIsoDate: string) => Promise<void> | void;
  editingDateInstanceId?: string | null;
  onStartEditDate?: (instanceId: string) => void;
  onCancelEditDate?: () => void;
  permissions?: ShowPermissions;
  onDeleteInstance: (instanceId: string) => void;
  onOpenStatsDrawer: () => void;
  onSelectSlotPerformer: (
    instanceId: string,
    existingSlot: ShowInstancePerformer | null,
    targetPosition: number,
    selection: PerformerTypeaheadSelection
  ) => void;
  onMultiLinePaste?: (
    instanceId: string,
    existingSlot: ShowInstancePerformer | null,
    targetPosition: number,
    lines: string[]
  ) => void;
  onSlotStatusChange: (
    instanceId: string,
    slotId: string,
    nextStatus: 'pending' | 'confirmed' | 'dropped'
  ) => void;
  onSlotTimeChange: (instanceId: string, slotId: string, normalizedTime: string) => void;
  onRemoveSlot: (instanceId: string, slotId: string) => void;
  onReorderSlots: (instanceId: string, orderedActiveAndDroppedIds: string[]) => void;
  onAddBackup: (instanceId: string, selection: PerformerTypeaheadSelection) => void;
  onPromoteBackup: (instanceId: string, backupSlotId: string) => void;
  onLogConfirmationContact: (instanceId: string, performerId: string) => void;
  toBookPerformers?: ShowToBookPerformer[];
  onAddToBookPerformer?: (selection: PerformerTypeaheadSelection) => void;
  onRemoveToBookPerformer?: (id: string) => void;
  onReorderToBookPerformers?: (fromIndex: number, toIndex: number) => void;
  onMoveSlotBetweenInstances?: (
    sourceInstanceId: string,
    sourceSlotId: string,
    targetInstanceId: string,
    targetPosition: number
  ) => void;
  onDropToBookPerformer?: (
    item: ShowToBookPerformer,
    targetInstanceId: string,
    targetPosition: number
  ) => void;
}

type DragPayload =
  | {
      kind: 'slot';
      instanceId: string;
      slotId: string;
      visibleIndex: number;
    }
  | {
      kind: 'to-book';
      item: ShowToBookPerformer;
    };

function formatInstanceHeader(showDate: string) {
  const date = new Date(showDate);
  if (Number.isNaN(date.getTime())) {
    return { month: '', dateText: showDate, dayAndTime: '' };
  }
  const month = date.toLocaleDateString(undefined, { month: 'long' });
  const dateText = date.toLocaleDateString();
  const day = date.toLocaleDateString(undefined, { weekday: 'long' });
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return { month, dateText, dayAndTime: `${day} · ${time}` };
}

export function ScheduleSheet({
  currentShow,
  allShows,
  instances,
  instancePerformers,
  performersCatalog,
  statsMap,
  contactSummaries,
  saveState,
  onSwitchShow,
  onOpenCreateShow,
  onArchiveShow,
  onOpenSettings,
  onOpenShareModal,
  onEditTicketLink,
  onCopyError,
  onOpenCreateInstance,
  onCreateInlineInstance,
  onDuplicateInstance,
  onUpdateInstanceDate,
  editingDateInstanceId,
  onStartEditDate,
  onCancelEditDate,
  permissions: permissionsProp,
  onDeleteInstance,
  onOpenStatsDrawer,
  onSelectSlotPerformer,
  onMultiLinePaste,
  onSlotStatusChange,
  onSlotTimeChange,
  onRemoveSlot,
  onReorderSlots,
  onAddBackup,
  onPromoteBackup,
  onLogConfirmationContact,
  toBookPerformers = [],
  onAddToBookPerformer,
  onRemoveToBookPerformer,
  onReorderToBookPerformers,
  onMoveSlotBetweenInstances,
  onDropToBookPerformer,
}: ScheduleSheetProps) {
  const permissions = permissionsProp ?? getShowPermissions('owner');
  const [showDroppedInline, setShowDroppedInline] = useState(true);
  const [backupsExpanded, setBackupsExpanded] = useState(true);
  const [addingBackupFor, setAddingBackupFor] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragPayload | null>(null);
  const dragStateRef = useRef<DragPayload | null>(null);
  const [dragOver, setDragOver] = useState<{ instanceId: string; visibleIndex: number } | null>(null);
  const [copiedMessageFor, setCopiedMessageFor] = useState<string | null>(null);
  const [copiedBookingFor, setCopiedBookingFor] = useState<string | null>(null);
  const [copiedTicketFor, setCopiedTicketFor] = useState<string | null>(null);
  const [copiedRunOrderFor, setCopiedRunOrderFor] = useState<string | null>(null);
  const [toBookOpen, setToBookOpen] = useState(false);

  const [newDateText, setNewDateText] = useState('');
  const [newDateError, setNewDateError] = useState<string | null>(null);
  const [isCreatingInlineDate, setIsCreatingInlineDate] = useState(false);

  const [editDateText, setEditDateText] = useState('');
  const [editDateError, setEditDateError] = useState<string | null>(null);
  const editDateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingDateInstanceId) {
      const target = instances.find((i) => i.id === editingDateInstanceId);
      setEditDateText(target ? formatInstanceHeader(target.show_date).dateText : '');
      setEditDateError(null);
      setTimeout(() => {
        editDateInputRef.current?.focus();
        editDateInputRef.current?.select();
      }, 0);
    }
  }, [editingDateInstanceId, instances]);

  const copyToClipboard = async (text: string, onSuccess?: () => void): Promise<boolean> => {
    try {
      if (!navigator.clipboard?.writeText) {
        onCopyError?.('Clipboard is not available in this browser.');
        return false;
      }
      await navigator.clipboard.writeText(text);
      onSuccess?.();
      return true;
    } catch {
      onCopyError?.('Failed to copy to clipboard.');
      return false;
    }
  };

  const submitNewInlineDate = async (raw: string, performerLines?: string[]) => {
    if (!onCreateInlineInstance) return;
    const trimmed = raw.trim();
    if (!trimmed) {
      setNewDateError(null);
      return;
    }
    const parsed = parseInlineShowDate(trimmed);
    if (!parsed) {
      setNewDateError('Invalid date (try e.g. 12/20/2026 8:00 PM)');
      return;
    }
    setNewDateError(null);
    setIsCreatingInlineDate(true);
    try {
      await onCreateInlineInstance(parsed.isoDate, performerLines);
      setNewDateText('');
    } finally {
      setIsCreatingInlineDate(false);
    }
  };

  const handleNewDateKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void submitNewInlineDate(newDateText);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setNewDateText('');
      setNewDateError(null);
    }
  };

  const handleNewDatePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (!onCreateInlineInstance) return;
    const text = e.clipboardData.getData('text/plain');
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length > 1) {
      e.preventDefault();
      const [firstLine, ...performerLines] = lines;
      setNewDateText(firstLine);
      void submitNewInlineDate(firstLine, performerLines);
    }
  };

  const submitEditDate = async (instanceId: string) => {
    if (!onUpdateInstanceDate) {
      onCancelEditDate?.();
      return;
    }
    const parsed = parseInlineShowDate(editDateText);
    if (!parsed) {
      setEditDateError('Invalid date');
      return;
    }
    setEditDateError(null);
    await onUpdateInstanceDate(instanceId, parsed.isoDate);
  };

  const showNewDateCol = Boolean(permissions.canManageDates && onCreateInlineInstance);

  const columnData = useMemo(() => {
    return instances.map((instance) => {
      const allEntries = instancePerformers[instance.id] ?? [];
      const backups = allEntries
        .filter((p) => p.performance_role === 'backup')
        .sort((a, b) => a.position - b.position);
      const lineup = allEntries
        .filter((p) => p.performance_role !== 'backup')
        .sort((a, b) => a.position - b.position);

      const visibleLineup = showDroppedInline
        ? lineup
        : lineup.filter((p) => !isDroppedStatus(p.booking_status));

      const activeEntries = lineup.filter((p) => !isDroppedStatus(p.booking_status));
      const dropCount = lineup.length - activeEntries.length;
      const totalMinutes = activeEntries.reduce(
        (sum, p) =>
          sum + parsePerformanceTime(p.performance_time ?? currentShow.default_performer_time ?? DEFAULT_PERFORMANCE_TIME),
        0
      );

      const activePerformerIds = new Set(activeEntries.map((p) => p.performer_id));
      const allBackupAndActiveIds = new Set([
        ...activeEntries.map((p) => p.performer_id),
        ...backups.map((p) => p.performer_id),
      ]);

      return {
        instance,
        lineup,
        visibleLineup,
        activeEntries,
        backups,
        activeCount: activeEntries.length,
        dropCount,
        totalMinutes,
        activePerformerIds,
        allBackupAndActiveIds,
      };
    });
  }, [instances, instancePerformers, showDroppedInline, currentShow.default_performer_time]);

  const maxVisibleSlots = useMemo(
    () => columnData.reduce((max, col) => Math.max(max, col.visibleLineup.length), 0),
    [columnData]
  );

  // Always show at least 1 trailing "+ Add performer" row
  const totalSlotRows = maxVisibleSlots + 1;

  const reorderWithinColumn = (instanceId: string, fromVisibleIdx: number, toVisibleIdx: number) => {
    if (fromVisibleIdx === toVisibleIdx) return;
    const col = columnData.find((c) => c.instance.id === instanceId);
    if (!col) return;
    if (
      fromVisibleIdx < 0 ||
      toVisibleIdx < 0 ||
      fromVisibleIdx >= col.visibleLineup.length ||
      toVisibleIdx >= col.visibleLineup.length
    ) {
      return;
    }

    const nextVisible = [...col.visibleLineup];
    const [moved] = nextVisible.splice(fromVisibleIdx, 1);
    nextVisible.splice(toVisibleIdx, 0, moved);

    if (showDroppedInline) {
      onReorderSlots(
        instanceId,
        nextVisible.map((p) => p.id)
      );
      return;
    }

    // Preserve hidden dropped items in their relative slots while reordering visible items
    let visibleCursor = 0;
    const combinedIds = col.lineup.map((entry) => {
      if (isDroppedStatus(entry.booking_status)) {
        return entry.id;
      }
      const next = nextVisible[visibleCursor++];
      return next.id;
    });
    onReorderSlots(instanceId, combinedIds);
  };

  const renderSaveBadge = () => {
    if (saveState === 'saving') {
      return <span className="small text-info">Saving…</span>;
    }
    if (saveState === 'saved') {
      return (
        <span className="small text-success d-inline-flex align-items-center gap-1">
          <FaCheckCircle aria-hidden="true" /> Saved
        </span>
      );
    }
    if (saveState === 'error') {
      return (
        <span className="small text-warning d-inline-flex align-items-center gap-1">
          <FaExclamationCircle aria-hidden="true" /> Save failed
        </span>
      );
    }
    return null;
  };

  return (
    <div className="schedule-sheet-shell">
      <div className="schedule-sheet-toolbar">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <Form.Select
            size="sm"
            aria-label="Select show"
            value={currentShow.id}
            onChange={(e) => onSwitchShow(e.target.value)}
            style={{ width: 'auto', minWidth: '180px', fontWeight: 600 }}
          >
            {allShows.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </Form.Select>

          <Button
            size="sm"
            variant="outline-light"
            onClick={onOpenCreateShow}
            className="d-inline-flex align-items-center gap-1"
          >
            <FaPlus aria-hidden="true" /> New Show
          </Button>

          {permissions.canArchiveOrDelete && onArchiveShow && (
            <Button
              size="sm"
              variant="outline-warning"
              onClick={onArchiveShow}
              aria-label="Archive show"
              title="Archive show"
              className="d-inline-flex align-items-center gap-1"
            >
              <FaArchive aria-hidden="true" /> Archive Show
            </Button>
          )}

          {permissions.canManageShares && onOpenShareModal && (
            <Button
              size="sm"
              variant="outline-light"
              onClick={onOpenShareModal}
              aria-label="Share show"
              title="Share show"
              className="d-inline-flex align-items-center gap-1"
            >
              <FaShareAlt aria-hidden="true" /> Share
            </Button>
          )}

          {permissions.canEditSettings && onOpenSettings && (
            <Button
              size="sm"
              variant="outline-light"
              onClick={onOpenSettings}
              aria-label="Show settings"
              title="Show settings"
              className="d-inline-flex align-items-center gap-1"
            >
              <FaCog aria-hidden="true" /> Settings
            </Button>
          )}

          {renderSaveBadge()}
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          <Form.Check
            type="switch"
            id="toggle-show-dropped-inline"
            label="Show Dropped Inline"
            checked={showDroppedInline}
            onChange={(e) => setShowDroppedInline(e.target.checked)}
            className="mb-0 small"
          />

          <Button
            size="sm"
            variant={toBookOpen ? 'light' : 'outline-light'}
            onClick={() => setToBookOpen((prev) => !prev)}
            className="d-inline-flex align-items-center gap-1"
          >
            <FaListUl aria-hidden="true" /> To Book ({toBookPerformers.length})
          </Button>

          <Button
            size="sm"
            variant="outline-light"
            onClick={onOpenStatsDrawer}
            className="d-inline-flex align-items-center gap-1"
          >
            <FaUsers aria-hidden="true" /> Roster &amp; Stats ({performersCatalog.length})
          </Button>

          {permissions.canManageDates && (
            <Button
              size="sm"
              variant="success"
              onClick={onOpenCreateInstance}
              data-testid="create-instance-button"
              className="d-inline-flex align-items-center gap-1"
            >
              <FaPlus aria-hidden="true" /> Add Show Date
            </Button>
          )}
        </div>
      </div>

      <div className="schedule-sheet-body">
        <ToBookDrawer
          open={toBookOpen}
          onToggle={() => setToBookOpen((prev) => !prev)}
          items={toBookPerformers}
          performersCatalog={performersCatalog}
          statsMap={statsMap}
          readOnly={!permissions.canManageLineup}
          onAddPerformer={(selection) => onAddToBookPerformer?.(selection)}
          onRemoveItem={(id) => onRemoveToBookPerformer?.(id)}
          onReorderItems={onReorderToBookPerformers}
          onDragStartItem={(item, e) => {
            const payload: DragPayload = { kind: 'to-book', item };
            dragStateRef.current = payload;
            setDragState(payload);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', item.id);
          }}
          onDragEndItem={() => {
            dragStateRef.current = null;
            setDragState(null);
            setDragOver(null);
          }}
        />

      {instances.length === 0 ? (
        <div className="text-center py-5 px-3 flex-grow-1">
          <h4 className="text-muted mb-2">No show dates scheduled yet</h4>
          <p className="text-muted small mb-3">
            Add your first show date to start building your side-by-side lineup spreadsheet.
          </p>
          {permissions.canManageDates && onCreateInlineInstance && (
            <div className="mx-auto mb-3" style={{ maxWidth: '280px' }}>
              <Form.Control
                size="sm"
                type="text"
                aria-label="New show date"
                placeholder="Type or paste date (e.g. 12/20/2026)"
                value={newDateText}
                disabled={isCreatingInlineDate}
                onChange={(e) => {
                  setNewDateText(e.target.value);
                  if (newDateError) setNewDateError(null);
                }}
                onKeyDown={handleNewDateKeyDown}
                onPaste={handleNewDatePaste}
                className="schedule-inline-date-input"
              />
              {newDateError && <div className="text-danger small mt-1">{newDateError}</div>}
            </div>
          )}
          {permissions.canManageDates && (
            <Button variant="primary" size="sm" onClick={onOpenCreateInstance}>
              <FaPlus className="me-1" aria-hidden="true" /> Add First Show Date
            </Button>
          )}
        </div>
      ) : (
        <div className="schedule-sheet-scroll">
          <table className="schedule-sheet-table">
            <thead>
              <tr>
                <th className="schedule-sheet-idx-col" scope="col">
                  #
                </th>
                {columnData.map((col) => {
                  const { instance } = col;
                  const { month, dateText, dayAndTime } = formatInstanceHeader(instance.show_date);
                  return (
                    <th key={instance.id} scope="col" title={instance.notes || undefined}>
                      <div className="d-flex justify-content-between align-items-start gap-1">
                        <div className="flex-grow-1 text-center">
                          {editingDateInstanceId === instance.id ? (
                            <div className="px-1">
                              <Form.Control
                                ref={editDateInputRef}
                                size="sm"
                                type="text"
                                aria-label="Edit show date"
                                value={editDateText}
                                onChange={(e) => {
                                  setEditDateText(e.target.value);
                                  if (editDateError) setEditDateError(null);
                                }}
                                onBlur={() => void submitEditDate(instance.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void submitEditDate(instance.id);
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    onCancelEditDate?.();
                                  }
                                }}
                                className="schedule-inline-date-input"
                              />
                              {editDateError && (
                                <div className="text-danger" style={{ fontSize: '10px' }}>
                                  {editDateError}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div
                              onClick={() => {
                                if (permissions.canManageDates && onStartEditDate) {
                                  onStartEditDate(instance.id);
                                }
                              }}
                              style={permissions.canManageDates && onStartEditDate ? { cursor: 'pointer' } : undefined}
                              title={permissions.canManageDates && onStartEditDate ? 'Click to edit date' : undefined}
                            >
                              <div className="schedule-date-month">{month}</div>
                              <div className="schedule-date-num">{dateText}</div>
                              <div className="schedule-date-day">{dayAndTime}</div>
                            </div>
                          )}
                          <div className="d-flex justify-content-center align-items-center gap-2 mt-1">
                            <button
                              type="button"
                              className="btn btn-link btn-sm text-secondary p-0"
                              title="Copy group chat message"
                              aria-label={`Copy group chat message for ${dateText}`}
                              onClick={() => {
                                const msg = renderGroupChatMessage(currentShow.message_template, {
                                  showTitle: currentShow.title,
                                  showDateIso: instance.show_date,
                                  address: currentShow.address,
                                  callTimeOffsetMinutes: currentShow.call_time_offset_minutes,
                                  ticketUrl: instance.ticket_url,
                                });
                                void copyToClipboard(msg, () => {
                                  setCopiedMessageFor(instance.id);
                                  setTimeout(() => {
                                    setCopiedMessageFor((prev) => (prev === instance.id ? null : prev));
                                  }, 2000);
                                });
                              }}
                            >
                              {copiedMessageFor === instance.id ? (
                                <FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />
                              ) : (
                                <FaCommentDots aria-hidden="true" style={{ fontSize: '12px' }} />
                              )}
                            </button>

                            <button
                              type="button"
                              className="btn btn-link btn-sm text-secondary p-0"
                              title="Copy booking message"
                              aria-label={`Copy booking message for ${dateText}`}
                              onClick={() => {
                                const msg = renderBookingMessage(currentShow.booking_message_template, {
                                  showTitle: currentShow.title,
                                  showDateIso: instance.show_date,
                                  address: currentShow.address,
                                  callTimeOffsetMinutes: currentShow.call_time_offset_minutes,
                                  ticketUrl: instance.ticket_url,
                                });
                                void copyToClipboard(msg, () => {
                                  setCopiedBookingFor(instance.id);
                                  setTimeout(() => {
                                    setCopiedBookingFor((prev) => (prev === instance.id ? null : prev));
                                  }, 2000);
                                });
                              }}
                            >
                              {copiedBookingFor === instance.id ? (
                                <FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />
                              ) : (
                                <FaPaperPlane aria-hidden="true" style={{ fontSize: '12px' }} />
                              )}
                            </button>

                            <button
                              type="button"
                              className={`btn btn-link btn-sm p-0 ${col.activeCount === 0 ? 'text-muted opacity-50' : 'text-secondary'}`}
                              disabled={col.activeCount === 0}
                              title={
                                col.activeCount === 0
                                  ? 'No active performers to copy'
                                  : copiedRunOrderFor === instance.id
                                    ? 'Copied'
                                    : 'Copy run order'
                              }
                              aria-label={`Copy run order for ${dateText}`}
                              onClick={() => {
                                const text = formatRunOrder(
                                  col.activeEntries,
                                  currentShow.default_performer_time ?? DEFAULT_PERFORMANCE_TIME
                                );
                                if (!text) return;
                                void copyToClipboard(text, () => {
                                  setCopiedRunOrderFor(instance.id);
                                  setTimeout(() => {
                                    setCopiedRunOrderFor((prev) => (prev === instance.id ? null : prev));
                                  }, 2000);
                                });
                              }}
                            >
                              {copiedRunOrderFor === instance.id ? (
                                <FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />
                              ) : (
                                <FaListOl aria-hidden="true" style={{ fontSize: '12px' }} />
                              )}
                            </button>

                            {instance.ticket_url ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm text-primary p-0"
                                  title={`Copy ticket link: ${instance.ticket_url}`}
                                  aria-label={`Copy ticket link for ${dateText}`}
                                  onClick={() => {
                                    void copyToClipboard(instance.ticket_url!, () => {
                                      setCopiedTicketFor(instance.id);
                                      setTimeout(() => {
                                        setCopiedTicketFor((prev) => (prev === instance.id ? null : prev));
                                      }, 2000);
                                    });
                                  }}
                                >
                                  {copiedTicketFor === instance.id ? (
                                    <FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />
                                  ) : (
                                    <FaTicketAlt aria-hidden="true" style={{ fontSize: '12px' }} />
                                  )}
                                </button>
                                {permissions.canManageDates && onEditTicketLink && (
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm text-secondary p-0"
                                    title="Edit ticket link"
                                    aria-label={`Edit ticket link for ${dateText}`}
                                    onClick={() => onEditTicketLink(instance)}
                                  >
                                    <FaEdit aria-hidden="true" style={{ fontSize: '11px' }} />
                                  </button>
                                )}
                              </>
                            ) : (
                              permissions.canManageDates &&
                              onEditTicketLink && (
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm text-muted p-0"
                                  title="Add ticket link"
                                  aria-label={`Add ticket link for ${dateText}`}
                                  onClick={() => onEditTicketLink(instance)}
                                >
                                  <FaTicketAlt aria-hidden="true" style={{ fontSize: '12px' }} />
                                </button>
                              )
                            )}

                            {permissions.canManageDates && onDuplicateInstance && (
                              <button
                                type="button"
                                className="btn btn-link btn-sm text-secondary p-0"
                                title="Duplicate show date"
                                aria-label={`Duplicate show date ${dateText}`}
                                onClick={() => onDuplicateInstance(instance.id)}
                              >
                                <FaCopy aria-hidden="true" style={{ fontSize: '11px' }} />
                              </button>
                            )}
                          </div>
                        </div>
                        {permissions.canManageDates && (
                          <button
                            type="button"
                            className="btn btn-link btn-sm text-danger p-0"
                            title="Delete show date"
                            aria-label={`Delete show date ${dateText}`}
                            data-testid={`delete-instance-button-${instance.id}`}
                            onClick={() => onDeleteInstance(instance.id)}
                          >
                            <FaTrash aria-hidden="true" style={{ fontSize: '11px' }} />
                          </button>
                        )}
                      </div>
                    </th>
                  );
                })}
                {showNewDateCol && (
                  <th scope="col" className="schedule-new-date-col align-top">
                    <div className="schedule-date-month mb-1">New Date</div>
                    <Form.Control
                      size="sm"
                      type="text"
                      aria-label="New show date"
                      placeholder="Date or paste..."
                      value={newDateText}
                      disabled={isCreatingInlineDate}
                      onChange={(e) => {
                        setNewDateText(e.target.value);
                        if (newDateError) setNewDateError(null);
                      }}
                      onBlur={() => void submitNewInlineDate(newDateText)}
                      onKeyDown={handleNewDateKeyDown}
                      onPaste={handleNewDatePaste}
                      className="schedule-inline-date-input"
                    />
                    {newDateError && (
                      <div className="text-danger mt-1" style={{ fontSize: '10px' }}>
                        {newDateError}
                      </div>
                    )}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: totalSlotRows }, (_, rowIndex) => (
                <tr key={rowIndex} data-testid={`schedule-slot-row-${rowIndex}`}>
                  <td className="schedule-sheet-idx-col">{rowIndex + 1}</td>
                  {columnData.map((col) => {
                    const entry = col.visibleLineup[rowIndex] ?? null;
                    const isFirstEmpty = !entry && rowIndex === col.visibleLineup.length;
                    const activeExcludingCurrent = new Set(col.activePerformerIds);
                    if (entry) {
                      activeExcludingCurrent.delete(entry.performer_id);
                    }
                    const contactSummary = entry
                      ? (contactSummaries[col.instance.id] ?? []).find(
                          (cs) => cs.performer_id === entry.performer_id
                        )
                      : undefined;

                    return (
                      <td key={col.instance.id}>
                        <LineupSlotCell
                          slotPerformersEntry={entry}
                          isAddPrompt={isFirstEmpty}
                          slotIndex={rowIndex}
                          canReorder={Boolean(entry)}
                          performersCatalog={performersCatalog}
                          statsMap={statsMap}
                          activePerformerIdsOnDate={activeExcludingCurrent}
                          contactSummary={contactSummary}
                          onSelectPerformer={(selection) =>
                            onSelectSlotPerformer(
                              col.instance.id,
                              entry,
                              entry ? entry.position : col.lineup.length,
                              selection
                            )
                          }
                          onMultiLinePaste={
                            onMultiLinePaste
                              ? (lines) =>
                                  onMultiLinePaste(
                                    col.instance.id,
                                    entry,
                                    entry ? entry.position : col.lineup.length,
                                    lines
                                  )
                              : undefined
                          }
                          onStatusChange={(nextStatus) => {
                            if (entry) {
                              onSlotStatusChange(col.instance.id, entry.id, nextStatus);
                            }
                          }}
                          onTimeChange={(normalizedTime) => {
                            if (entry) {
                              onSlotTimeChange(col.instance.id, entry.id, normalizedTime);
                            }
                          }}
                          onRemove={() => {
                            if (entry) {
                              onRemoveSlot(col.instance.id, entry.id);
                            }
                          }}
                          onMoveUp={
                            entry && rowIndex > 0
                              ? () => reorderWithinColumn(col.instance.id, rowIndex, rowIndex - 1)
                              : undefined
                          }
                          onMoveDown={
                            entry && rowIndex < col.visibleLineup.length - 1
                              ? () => reorderWithinColumn(col.instance.id, rowIndex, rowIndex + 1)
                              : undefined
                          }
                          onLogConfirmationContact={
                            entry
                              ? () => onLogConfirmationContact(col.instance.id, entry.performer_id)
                              : undefined
                          }
                          readOnly={!permissions.canManageLineup}
                          draggableProps={
                            permissions.canManageLineup
                              ? {
                                  draggable: Boolean(entry),
                                  isDragging:
                                    Boolean(entry) &&
                                    dragState?.kind === 'slot' &&
                                    dragState.instanceId === col.instance.id &&
                                    dragState.slotId === entry?.id,
                                  isDragOver:
                                    dragOver?.instanceId === col.instance.id &&
                                    dragOver?.visibleIndex === rowIndex &&
                                    !(
                                      dragState?.kind === 'slot' &&
                                      dragState.instanceId === col.instance.id &&
                                      dragState.visibleIndex === rowIndex
                                    ),
                                  onDragStart: (e) => {
                                    if (!entry) return;
                                    const payload: DragPayload = {
                                      kind: 'slot',
                                      instanceId: col.instance.id,
                                      slotId: entry.id,
                                      visibleIndex: rowIndex,
                                    };
                                    dragStateRef.current = payload;
                                    setDragState(payload);
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', entry.id);
                                  },
                                  onDragOver: (e) => {
                                    if (!dragStateRef.current) {
                                      return;
                                    }
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                    setDragOver({ instanceId: col.instance.id, visibleIndex: rowIndex });
                                  },
                                  onDragLeave: () => {
                                    setDragOver(null);
                                  },
                                  onDrop: (e) => {
                                    e.preventDefault();
                                    const activeDrag = dragStateRef.current;
                                    const targetPosition = entry ? entry.position : col.lineup.length;
                                    if (activeDrag?.kind === 'slot') {
                                      if (activeDrag.instanceId === col.instance.id) {
                                        if (entry) {
                                          reorderWithinColumn(
                                            col.instance.id,
                                            activeDrag.visibleIndex,
                                            rowIndex
                                          );
                                        } else if (col.visibleLineup.length > 0) {
                                          reorderWithinColumn(
                                            col.instance.id,
                                            activeDrag.visibleIndex,
                                            col.visibleLineup.length - 1
                                          );
                                        }
                                      } else {
                                        onMoveSlotBetweenInstances?.(
                                          activeDrag.instanceId,
                                          activeDrag.slotId,
                                          col.instance.id,
                                          targetPosition
                                        );
                                      }
                                    } else if (activeDrag?.kind === 'to-book') {
                                      onDropToBookPerformer?.(
                                        activeDrag.item,
                                        col.instance.id,
                                        targetPosition
                                      );
                                    }
                                    dragStateRef.current = null;
                                    setDragState(null);
                                    setDragOver(null);
                                  },
                                  onDragEnd: () => {
                                    dragStateRef.current = null;
                                    setDragState(null);
                                    setDragOver(null);
                                  },
                                }
                              : undefined
                          }
                        />
                      </td>
                    );
                  })}
                  {showNewDateCol && <td className="schedule-new-date-col bg-light" />}
                </tr>
              ))}

              {/* Summary Row */}
              <tr className="schedule-summary-row" data-testid="schedule-summary-row">
                <td className="schedule-sheet-idx-col">Σ</td>
                {columnData.map((col) => (
                  <td key={col.instance.id}>
                    {col.activeCount} active
                    {col.dropCount > 0 ? ` (${col.dropCount} drop${col.dropCount === 1 ? '' : 's'})` : ''}
                    {' · '}
                    {formatTotalRuntime(col.totalMinutes)}
                  </td>
                ))}
                {showNewDateCol && <td className="schedule-new-date-col" />}
              </tr>

              {/* Collapsible Backups Section */}
              <tr className="schedule-backups-hdr">
                <td className="schedule-sheet-idx-col">
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-secondary"
                    aria-label={backupsExpanded ? 'Collapse backups' : 'Expand backups'}
                    onClick={() => setBackupsExpanded((prev) => !prev)}
                  >
                    {backupsExpanded ? <FaChevronDown aria-hidden="true" /> : <FaChevronRight aria-hidden="true" />}
                  </button>
                </td>
                <td colSpan={columnData.length + (showNewDateCol ? 1 : 0)}>
                  Backups (In case someone drops — excluded from runtime)
                </td>
              </tr>

              {backupsExpanded && (
                <tr data-testid="schedule-backups-row">
                  <td className="schedule-sheet-idx-col">B</td>
                  {columnData.map((col) => (
                    <td key={col.instance.id} className="align-top bg-white">
                      {col.backups.map((backup) => {
                        const backupName = backup.performer_profile?.stage_name || 'Unnamed Performer';
                        return (
                          <div key={backup.id} className="backup-item-row">
                            <span className="text-truncate">{backupName}</span>
                            {permissions.canManageLineup && (
                              <span className="d-inline-flex align-items-center gap-1 flex-shrink-0">
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 text-success"
                                  aria-label={`Promote ${backupName} to lineup`}
                                  title="Promote to active lineup"
                                  onClick={() => onPromoteBackup(col.instance.id, backup.id)}
                                >
                                  <FaArrowUp aria-hidden="true" style={{ fontSize: '11px' }} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 text-danger"
                                  aria-label={`Remove backup ${backupName}`}
                                  title="Remove backup"
                                  onClick={() => onRemoveSlot(col.instance.id, backup.id)}
                                >
                                  <FaTimes aria-hidden="true" style={{ fontSize: '11px' }} />
                                </button>
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {permissions.canManageLineup && (
                        addingBackupFor === col.instance.id ? (
                          <div className="p-1">
                            <PerformerTypeahead
                              performers={performersCatalog}
                              statsMap={statsMap}
                              activePerformerIdsOnDate={col.allBackupAndActiveIds}
                              placeholder="Add backup performer..."
                              autoFocus
                              onSelect={(selection) => {
                                setAddingBackupFor(null);
                                onAddBackup(col.instance.id, selection);
                              }}
                              onCancel={() => setAddingBackupFor(null)}
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="slot-empty-trigger py-1"
                            onClick={() => setAddingBackupFor(col.instance.id)}
                          >
                            + Add backup
                          </button>
                        )
                      )}
                    </td>
                  ))}
                  {showNewDateCol && <td className="schedule-new-date-col bg-light" />}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
}
