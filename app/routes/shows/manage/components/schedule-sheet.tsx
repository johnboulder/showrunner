import React, { useMemo, useState } from 'react';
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
} from 'react-icons/fa';
import type { Show, ShowInstance, ShowInstancePerformer } from '~/services/shows-service';
import type { PerformerProfile } from '~/services/performer-service';
import type { PerformerContactSummary } from '~/services/contact-log-service';
import { type PerformerStats, isDroppedStatus } from '../utils/performer-stats';
import {
  DEFAULT_PERFORMANCE_TIME,
  parsePerformanceTime,
  formatTotalRuntime,
} from '../utils/performance-time';
import { renderGroupChatMessage } from '../utils/message-template';
import { LineupSlotCell } from './lineup-slot-cell';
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
  onEditTicketLink?: (instance: ShowInstance) => void;
  onCopyError?: (message: string) => void;
  onOpenCreateInstance: () => void;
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
}

interface DragState {
  instanceId: string;
  slotId: string;
  visibleIndex: number;
}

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
  onEditTicketLink,
  onCopyError,
  onOpenCreateInstance,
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
}: ScheduleSheetProps) {
  const [showDroppedInline, setShowDroppedInline] = useState(true);
  const [backupsExpanded, setBackupsExpanded] = useState(true);
  const [addingBackupFor, setAddingBackupFor] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [dragOver, setDragOver] = useState<{ instanceId: string; visibleIndex: number } | null>(null);
  const [copiedMessageFor, setCopiedMessageFor] = useState<string | null>(null);
  const [copiedTicketFor, setCopiedTicketFor] = useState<string | null>(null);

  const copyToClipboard = async (text: string, onSuccess: () => void) => {
    try {
      if (!navigator.clipboard?.writeText) {
        onCopyError?.('Clipboard is not available in this browser.');
        return;
      }
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      onCopyError?.('Failed to copy to clipboard.');
    }
  };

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

          {onArchiveShow && (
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

          {onOpenSettings && (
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
            variant="outline-light"
            onClick={onOpenStatsDrawer}
            className="d-inline-flex align-items-center gap-1"
          >
            <FaUsers aria-hidden="true" /> Roster &amp; Stats ({performersCatalog.length})
          </Button>

          <Button
            size="sm"
            variant="success"
            onClick={onOpenCreateInstance}
            data-testid="create-instance-button"
            className="d-inline-flex align-items-center gap-1"
          >
            <FaPlus aria-hidden="true" /> Add Show Date
          </Button>
        </div>
      </div>

      {instances.length === 0 ? (
        <div className="text-center py-5 px-3">
          <h4 className="text-muted mb-2">No show dates scheduled yet</h4>
          <p className="text-muted small mb-3">
            Add your first show date to start building your side-by-side lineup spreadsheet.
          </p>
          <Button variant="primary" size="sm" onClick={onOpenCreateInstance}>
            <FaPlus className="me-1" aria-hidden="true" /> Add First Show Date
          </Button>
        </div>
      ) : (
        <div className="schedule-sheet-scroll">
          <table className="schedule-sheet-table">
            <thead>
              <tr>
                <th className="schedule-sheet-idx-col" scope="col">
                  #
                </th>
                {columnData.map(({ instance }) => {
                  const { month, dateText, dayAndTime } = formatInstanceHeader(instance.show_date);
                  return (
                    <th key={instance.id} scope="col" title={instance.notes || undefined}>
                      <div className="d-flex justify-content-between align-items-start gap-1">
                        <div className="flex-grow-1 text-center">
                          <div className="schedule-date-month">{month}</div>
                          <div className="schedule-date-num">{dateText}</div>
                          <div className="schedule-date-day">{dayAndTime}</div>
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
                                {onEditTicketLink && (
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
                          </div>
                        </div>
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
                      </div>
                    </th>
                  );
                })}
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
                          canReorder={Boolean(entry && col.visibleLineup.length > 1)}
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
                          draggableProps={
                            entry
                              ? {
                                  draggable: col.visibleLineup.length > 1,
                                  isDragging:
                                    dragState?.instanceId === col.instance.id &&
                                    dragState?.slotId === entry.id,
                                  isDragOver:
                                    dragOver?.instanceId === col.instance.id &&
                                    dragOver?.visibleIndex === rowIndex &&
                                    dragState?.instanceId === col.instance.id &&
                                    dragState?.visibleIndex !== rowIndex,
                                  onDragStart: (e) => {
                                    setDragState({
                                      instanceId: col.instance.id,
                                      slotId: entry.id,
                                      visibleIndex: rowIndex,
                                    });
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', entry.id);
                                  },
                                  onDragOver: (e) => {
                                    if (!dragState || dragState.instanceId !== col.instance.id) {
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
                                    if (dragState && dragState.instanceId === col.instance.id) {
                                      reorderWithinColumn(
                                        col.instance.id,
                                        dragState.visibleIndex,
                                        rowIndex
                                      );
                                    }
                                    setDragState(null);
                                    setDragOver(null);
                                  },
                                  onDragEnd: () => {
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
                <td colSpan={columnData.length}>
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
                          </div>
                        );
                      })}
                      {addingBackupFor === col.instance.id ? (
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
                      )}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
