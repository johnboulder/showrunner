import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Button, Modal, Form, Alert, Spinner, Breadcrumb } from 'react-bootstrap';
import { ProtectedRoute } from '../../../components/protected-route';
import { useOrg } from '~/contexts/org-context';
import {
  showsService,
  type Show,
  type ShowInstance,
  type ShowInstancePerformer,
  type BookingHistoryRow,
} from '~/services/shows-service';
import { performerService, type PerformerProfile } from '~/services/performer-service';
import { contactLogService, type PerformerContactSummary } from '~/services/contact-log-service';
import { DEFAULT_PERFORMANCE_TIME } from './utils/performance-time';
import { computePerformerStatsMap, isDroppedStatus } from './utils/performer-stats';
import { ScheduleSheet } from './components/schedule-sheet';
import { PerformerStatsDrawer } from './components/performer-stats-drawer';
import { ShowSettingsModal } from './components/show-settings-modal';
import type { PerformerTypeaheadSelection } from './components/performer-typeahead';

export const meta = () => {
  return [
    { title: 'Manage Show - Showrunner' },
    { name: 'description', content: 'Spreadsheet show lineup planner' },
  ];
};

function toPerformerProfileSummary(profile: PerformerProfile) {
  return {
    id: profile.id,
    user_id: profile.userId ?? '',
    stage_name: profile.stageName,
    bio: profile.bio,
    specialties: profile.specialties,
    hourly_rate: profile.hourlyRate,
    profile_image_url: profile.profileImageUrl,
  };
}

function isTempId(id: string): boolean {
  return id.startsWith('temp-');
}

function getNextAppendPosition(entries: ShowInstancePerformer[], onlyLineup: boolean): number {
  const target = onlyLineup ? entries.filter((p) => p.performance_role !== 'backup') : entries;
  if (target.length === 0) return 0;
  return target.reduce((max, p) => Math.max(max, p.position), -1) + 1;
}

function compactLineupPositions(entries: ShowInstancePerformer[]): ShowInstancePerformer[] {
  const backups = entries.filter((p) => p.performance_role === 'backup');
  const lineup = entries
    .filter((p) => p.performance_role !== 'backup')
    .sort((a, b) => a.position - b.position)
    .map((p, idx) => ({ ...p, position: idx }));
  return [...lineup, ...backups];
}

function ManageShow() {
  const { showId } = useParams<{ showId: string }>();
  const navigate = useNavigate();
  const { activeOrg, isLoading: orgLoading } = useOrg();

  const [show, setShow] = useState<Show | null>(null);
  const [allShows, setAllShows] = useState<Show[]>([]);
  const [instances, setInstances] = useState<ShowInstance[]>([]);
  const [instancePerformers, setInstancePerformers] = useState<Record<string, ShowInstancePerformer[]>>({});
  const [bookingHistory, setBookingHistory] = useState<BookingHistoryRow[]>([]);
  const [performersCatalog, setPerformersCatalog] = useState<PerformerProfile[]>([]);
  const [contactSummaries, setContactSummaries] = useState<Record<string, PerformerContactSummary[]>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const inFlightCountRef = useRef(0);

  // Modals & Drawers
  const [showStatsDrawer, setShowStatsDrawer] = useState(false);
  const [showCreateInstanceModal, setShowCreateInstanceModal] = useState(false);
  const [isCreatingInstance, setIsCreatingInstance] = useState(false);
  const [newInstanceDate, setNewInstanceDate] = useState('');
  const [newInstanceTime, setNewInstanceTime] = useState('20:00');
  const [newInstanceNotes, setNewInstanceNotes] = useState('');

  const [showCreateShowModal, setShowCreateShowModal] = useState(false);
  const [isCreatingShow, setIsCreatingShow] = useState(false);
  const [newShowTitle, setNewShowTitle] = useState('');
  const [newShowDescription, setNewShowDescription] = useState('');

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [newInstanceTicketUrl, setNewInstanceTicketUrl] = useState('');
  const [editingTicketInstance, setEditingTicketInstance] = useState<ShowInstance | null>(null);
  const [ticketUrlInput, setTicketUrlInput] = useState('');
  const [ticketUrlError, setTicketUrlError] = useState<string | null>(null);
  const [isSavingTicketUrl, setIsSavingTicketUrl] = useState(false);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  const defaultPerformerTime = show?.default_performer_time || DEFAULT_PERFORMANCE_TIME;

  const statsMap = useMemo(() => computePerformerStatsMap(bookingHistory), [bookingHistory]);

  const loadAllData = useCallback(async () => {
    if (!showId || orgLoading) return;

    try {
      setIsLoading(true);
      setError(null);
      setSaveState('idle');

      const [showsRes, instancesRes, historyRes, performersRes] = await Promise.all([
        showsService.getShows(activeOrg?.id),
        showsService.getShowInstancesWithPerformers(showId),
        showsService.getOrgBookingHistory(activeOrg?.id),
        performerService.listAllPerformers(),
      ]);

      if (showsRes.error) {
        setShow(null);
        setError(showsRes.error.message || 'Failed to load shows');
        return;
      }

      const showsList = showsRes.data ?? [];
      setAllShows(showsList);
      const currentShow = showsList.find((s) => s.id === showId) ?? null;
      if (!currentShow) {
        setShow(null);
        return;
      }
      setShow(currentShow);

      const errors: string[] = [];

      if (instancesRes.error) {
        errors.push(instancesRes.error.message || 'Failed to load show dates');
      } else {
        const loadedInstances = instancesRes.data ?? [];
        setInstances(loadedInstances);

        const perfMap: Record<string, ShowInstancePerformer[]> = {};
        for (const inst of loadedInstances) {
          perfMap[inst.id] = inst.performers ?? [];
        }
        setInstancePerformers(perfMap);

        const contactEntries = await Promise.all(
          loadedInstances.map(async (inst) => {
            const res = await contactLogService.getContactSummaries(inst.id);
            return [inst.id, !res.error && res.data ? res.data : []] as const;
          })
        );
        setContactSummaries(Object.fromEntries(contactEntries));
      }

      if (historyRes.error) {
        errors.push(historyRes.error.message || 'Failed to load booking history');
      } else if (historyRes.data) {
        setBookingHistory(historyRes.data);
      }

      if (performersRes.error) {
        errors.push(performersRes.error.message || 'Failed to load performers');
      } else if (performersRes.data) {
        setPerformersCatalog(performersRes.data);
      }

      if (errors.length > 0) {
        setError(errors.join(' · '));
      }
    } catch {
      setError('Failed to load show data');
    } finally {
      setIsLoading(false);
    }
  }, [showId, activeOrg?.id, orgLoading]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const applyOptimisticMutation = async (
    mutateLocal: () => void,
    rollbackLocal: () => void,
    persistAsync: () => Promise<{ error?: any } | void>
  ) => {
    inFlightCountRef.current += 1;
    setSaveState('saving');
    setError(null);
    mutateLocal();

    try {
      const result = await persistAsync();
      if (result && result.error) {
        throw new Error(result.error.message || 'Failed to save change');
      }
      inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      if (inFlightCountRef.current === 0) {
        setSaveState('saved');
      }
    } catch (err) {
      inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      rollbackLocal();
      setSaveState('error');
      setError(err instanceof Error ? err.message : 'Failed to save change');
    }
  };

  const resolvePerformerFromSelection = async (
    selection: PerformerTypeaheadSelection
  ): Promise<PerformerProfile | null> => {
    if (selection.type === 'existing') {
      return selection.performer;
    }
    const { data, error: createError } = await performerService.findOrCreatePerformerByName(
      selection.stageName,
      null
    );
    if (createError || !data) {
      setSaveState('error');
      setError(createError?.message || `Failed to create performer "${selection.stageName}"`);
      return null;
    }
    setPerformersCatalog((prev) =>
      prev.some((p) => p.id === data.id)
        ? prev
        : [...prev, data].sort((a, b) => (a.stageName ?? '').localeCompare(b.stageName ?? ''))
    );
    return data;
  };

  const handleSelectSlotPerformer = async (
    instanceId: string,
    existingSlot: ShowInstancePerformer | null,
    targetPosition: number,
    selection: PerformerTypeaheadSelection
  ) => {
    if (existingSlot && isTempId(existingSlot.id)) return;

    const performer = await resolvePerformerFromSelection(selection);
    if (!performer) return;

    const instance = instances.find((i) => i.id === instanceId);
    const currentEntries = instancePerformers[instanceId] ?? [];
    const existingForPerformer = currentEntries.find((p) => p.performer_id === performer.id);

    // Collision-safe reuse: only reuse if the performer is currently a backup or dropped on this date.
    // Never silently overwrite an already-active lineup slot.
    if (existingForPerformer && existingForPerformer.id !== existingSlot?.id) {
      const isReusable =
        existingForPerformer.performance_role === 'backup' ||
        isDroppedStatus(existingForPerformer.booking_status);
      if (!isReusable) {
        setError(`${performer.stageName ?? 'Performer'} is already on this date's lineup.`);
        return;
      }
      if (isTempId(existingForPerformer.id)) return;

      const preservedTime = existingForPerformer.performance_time || DEFAULT_PERFORMANCE_TIME;
      const prevRow = existingForPerformer;
      const prevHistoryRow = bookingHistory.find((h) => h.id === existingForPerformer.id);
      const prevReplacedHistory = existingSlot
        ? bookingHistory.find((h) => h.id === existingSlot.id)
        : undefined;
      let deletedExistingSlot = false;

      await applyOptimisticMutation(
        () => {
          setInstancePerformers((prev) => {
            const list = (prev[instanceId] ?? [])
              .filter((p) => !existingSlot || p.id !== existingSlot.id)
              .map((p) =>
                p.id === existingForPerformer.id
                  ? {
                      ...p,
                      booking_status: 'pending' as const,
                      performance_role: null,
                      position: targetPosition,
                      performance_time: preservedTime,
                    }
                  : p
              );
            return { ...prev, [instanceId]: list };
          });
          setBookingHistory((prev) => {
            const filtered = existingSlot ? prev.filter((h) => h.id !== existingSlot.id) : prev;
            const existsInHistory = filtered.some((h) => h.id === existingForPerformer.id);
            if (existsInHistory) {
              return filtered.map((h) =>
                h.id === existingForPerformer.id
                  ? { ...h, booking_status: 'pending' as const, performance_role: null }
                  : h
              );
            }
            return [
              ...filtered,
              {
                id: existingForPerformer.id,
                show_instance_id: instanceId,
                performer_id: performer.id,
                booking_status: 'pending' as const,
                performance_role: null,
                show_id: showId ?? '',
                show_date: instance?.show_date ?? '',
              },
            ];
          });
        },
        () => {
          if (deletedExistingSlot) {
            void loadAllData();
            return;
          }
          setInstancePerformers((prev) => {
            const list = (prev[instanceId] ?? []).map((p) =>
              p.id === prevRow.id ? prevRow : p
            );
            if (existingSlot && !list.some((p) => p.id === existingSlot.id)) {
              list.push(existingSlot);
            }
            return { ...prev, [instanceId]: list.sort((a, b) => a.position - b.position) };
          });
          setBookingHistory((prev) => {
            let next = prevHistoryRow
              ? prev.map((h) => (h.id === prevRow.id ? prevHistoryRow : h))
              : prev.filter((h) => h.id !== prevRow.id);
            if (prevReplacedHistory && !next.some((h) => h.id === prevReplacedHistory.id)) {
              next = [...next, prevReplacedHistory];
            }
            return next;
          });
        },
        async () => {
          if (existingSlot) {
            const rm = await showsService.removePerformerFromShowInstance(existingSlot.id);
            if (rm.error) return rm;
            deletedExistingSlot = true;
          }
          return showsService.updateShowInstancePerformer(existingForPerformer.id, {
            booking_status: 'pending',
            performance_role: null,
            position: targetPosition,
            performance_time: preservedTime,
          });
        }
      );
      return;
    }

    // Replacing an existing slot with a different performer not yet on this date
    if (existingSlot) {
      if (existingSlot.performer_id === performer.id) return;
      const shouldResetStatus = isDroppedStatus(existingSlot.booking_status);
      const nextStatus = shouldResetStatus ? ('pending' as const) : existingSlot.booking_status;
      const prevSlot = existingSlot;

      await applyOptimisticMutation(
        () => {
          setInstancePerformers((prev) => ({
            ...prev,
            [instanceId]: (prev[instanceId] ?? []).map((p) =>
              p.id === existingSlot.id
                ? {
                    ...p,
                    performer_id: performer.id,
                    booking_status: nextStatus,
                    performer_profile: toPerformerProfileSummary(performer),
                  }
                : p
            ),
          }));
          setBookingHistory((prev) =>
            prev.map((h) =>
              h.id === existingSlot.id
                ? { ...h, performer_id: performer.id, booking_status: nextStatus }
                : h
            )
          );
        },
        () => {
          setInstancePerformers((prev) => ({
            ...prev,
            [instanceId]: (prev[instanceId] ?? []).map((p) =>
              p.id === prevSlot.id ? prevSlot : p
            ),
          }));
          setBookingHistory((prev) =>
            prev.map((h) =>
              h.id === prevSlot.id
                ? { ...h, performer_id: prevSlot.performer_id, booking_status: prevSlot.booking_status }
                : h
            )
          );
        },
        async () =>
          showsService.updateShowInstancePerformer(
            existingSlot.id,
            shouldResetStatus
              ? { performer_id: performer.id, booking_status: 'pending' }
              : { performer_id: performer.id }
          )
      );
      return;
    }

    // Adding a brand-new lineup entry to this show date
    const appendPosition = getNextAppendPosition(currentEntries, true);
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    const optimisticEntry: ShowInstancePerformer = {
      id: tempId,
      show_instance_id: instanceId,
      performer_id: performer.id,
      position: appendPosition,
      performance_role: null,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      performance_time: defaultPerformerTime,
      invited_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
      performer_profile: toPerformerProfileSummary(performer),
    };

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: [...(prev[instanceId] ?? []), optimisticEntry],
        }));
        setBookingHistory((prev) => [
          ...prev,
          {
            id: tempId,
            show_instance_id: instanceId,
            performer_id: performer.id,
            booking_status: 'pending',
            performance_role: null,
            show_id: showId ?? '',
            show_date: instance?.show_date ?? '',
          },
        ]);
      },
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).filter((p) => p.id !== tempId),
        }));
        setBookingHistory((prev) => prev.filter((h) => h.id !== tempId));
      },
      async () => {
        const res = await showsService.addPerformerToShowInstance({
          show_instance_id: instanceId,
          performer_id: performer.id,
          position: appendPosition,
          performance_role: null,
          booking_status: 'pending',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          performance_time: defaultPerformerTime,
        });
        if (res.error || !res.data) {
          return { error: res.error ?? { message: 'Failed to add performer' } };
        }
        const savedId = res.data.id;
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === tempId ? { ...res.data!, performer_profile: optimisticEntry.performer_profile } : p
          ),
        }));
        setBookingHistory((prev) =>
          prev.map((h) => (h.id === tempId ? { ...h, id: savedId } : h))
        );
        return { error: null };
      }
    );
  };

  const handleSlotStatusChange = async (
    instanceId: string,
    slotId: string,
    nextStatus: 'pending' | 'confirmed' | 'dropped'
  ) => {
    if (isTempId(slotId)) return;
    const prevEntry = (instancePerformers[instanceId] ?? []).find((p) => p.id === slotId);
    if (!prevEntry) return;
    const prevStatus = prevEntry.booking_status;

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === slotId ? { ...p, booking_status: nextStatus } : p
          ),
        }));
        setBookingHistory((prev) =>
          prev.map((h) => (h.id === slotId ? { ...h, booking_status: nextStatus } : h))
        );
      },
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === slotId ? { ...p, booking_status: prevStatus } : p
          ),
        }));
        setBookingHistory((prev) =>
          prev.map((h) => (h.id === slotId ? { ...h, booking_status: prevStatus } : h))
        );
      },
      async () => showsService.updatePerformerBookingStatus(slotId, nextStatus)
    );
  };

  const handleSlotTimeChange = async (
    instanceId: string,
    slotId: string,
    normalizedTime: string
  ) => {
    if (isTempId(slotId)) return;
    const prevEntry = (instancePerformers[instanceId] ?? []).find((p) => p.id === slotId);
    if (!prevEntry) return;
    const prevTime = prevEntry.performance_time;

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === slotId ? { ...p, performance_time: normalizedTime } : p
          ),
        }));
      },
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === slotId ? { ...p, performance_time: prevTime } : p
          ),
        }));
      },
      async () =>
        showsService.updateShowInstancePerformer(slotId, { performance_time: normalizedTime })
    );
  };

  const handleRemoveSlot = async (instanceId: string, slotId: string) => {
    if (isTempId(slotId)) return;
    const prevList = instancePerformers[instanceId] ?? [];
    const prevHistoryRow = bookingHistory.find((h) => h.id === slotId);

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: compactLineupPositions(
            (prev[instanceId] ?? []).filter((p) => p.id !== slotId)
          ),
        }));
        setBookingHistory((prev) => prev.filter((h) => h.id !== slotId));
      },
      () => {
        setInstancePerformers((prev) => ({ ...prev, [instanceId]: prevList }));
        if (prevHistoryRow) {
          setBookingHistory((prev) =>
            prev.some((h) => h.id === slotId) ? prev : [...prev, prevHistoryRow]
          );
        }
      },
      async () => showsService.removePerformerFromShowInstance(slotId)
    );
  };

  const handleReorderSlots = async (instanceId: string, orderedIds: string[]) => {
    if (orderedIds.some(isTempId)) return;
    const prevList = instancePerformers[instanceId] ?? [];
    const positionMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    const updates = orderedIds.map((id, position) => ({ id, position }));

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? [])
            .map((p) => (positionMap.has(p.id) ? { ...p, position: positionMap.get(p.id)! } : p))
            .sort((a, b) => a.position - b.position),
        }));
      },
      () => {
        setInstancePerformers((prev) => ({ ...prev, [instanceId]: prevList }));
      },
      async () => showsService.reorderShowInstancePerformers(updates)
    );
  };

  const handleAddBackup = async (instanceId: string, selection: PerformerTypeaheadSelection) => {
    const performer = await resolvePerformerFromSelection(selection);
    if (!performer) return;

    const currentEntries = instancePerformers[instanceId] ?? [];
    const existingForPerformer = currentEntries.find((p) => p.performer_id === performer.id);
    const nextBackupPosition = getNextAppendPosition(currentEntries, false);

    if (existingForPerformer) {
      if (isTempId(existingForPerformer.id)) return;
      const prevRow = existingForPerformer;
      const prevHistoryRow = bookingHistory.find((h) => h.id === existingForPerformer.id);

      await applyOptimisticMutation(
        () => {
          setInstancePerformers((prev) => ({
            ...prev,
            [instanceId]: (prev[instanceId] ?? []).map((p) =>
              p.id === existingForPerformer.id
                ? { ...p, performance_role: 'backup', booking_status: 'pending' as const, position: nextBackupPosition }
                : p
            ),
          }));
          setBookingHistory((prev) =>
            prev.map((h) =>
              h.id === existingForPerformer.id ? { ...h, performance_role: 'backup' } : h
            )
          );
        },
        () => {
          setInstancePerformers((prev) => ({
            ...prev,
            [instanceId]: (prev[instanceId] ?? []).map((p) =>
              p.id === prevRow.id ? prevRow : p
            ),
          }));
          if (prevHistoryRow) {
            setBookingHistory((prev) =>
              prev.map((h) => (h.id === prevRow.id ? prevHistoryRow : h))
            );
          }
        },
        async () =>
          showsService.updateShowInstancePerformer(existingForPerformer.id, {
            performance_role: 'backup',
            booking_status: 'pending',
            position: nextBackupPosition,
          })
      );
      return;
    }

    const tempId = `temp-backup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    const optimisticBackup: ShowInstancePerformer = {
      id: tempId,
      show_instance_id: instanceId,
      performer_id: performer.id,
      position: nextBackupPosition,
      performance_role: 'backup',
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      performance_time: defaultPerformerTime,
      invited_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
      performer_profile: toPerformerProfileSummary(performer),
    };

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: [...(prev[instanceId] ?? []), optimisticBackup],
        }));
      },
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).filter((p) => p.id !== tempId),
        }));
      },
      async () => {
        const res = await showsService.addPerformerToShowInstance({
          show_instance_id: instanceId,
          performer_id: performer.id,
          position: nextBackupPosition,
          performance_role: 'backup',
          booking_status: 'pending',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          performance_time: defaultPerformerTime,
        });
        if (res.error || !res.data) {
          return { error: res.error ?? { message: 'Failed to add backup' } };
        }
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === tempId ? { ...res.data!, performer_profile: optimisticBackup.performer_profile } : p
          ),
        }));
        return { error: null };
      }
    );
  };

  const handlePromoteBackup = async (instanceId: string, backupSlotId: string) => {
    if (isTempId(backupSlotId)) return;
    const currentEntries = instancePerformers[instanceId] ?? [];
    const backup = currentEntries.find((p) => p.id === backupSlotId);
    if (!backup) return;
    const nextPosition = getNextAppendPosition(currentEntries, true);
    const instance = instances.find((i) => i.id === instanceId);
    const prevHistoryRow = bookingHistory.find((h) => h.id === backupSlotId);

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === backupSlotId
              ? { ...p, performance_role: null, booking_status: 'pending' as const, position: nextPosition }
              : p
          ),
        }));
        setBookingHistory((prev) => {
          const exists = prev.some((h) => h.id === backupSlotId);
          if (exists) {
            return prev.map((h) =>
              h.id === backupSlotId
                ? { ...h, performance_role: null, booking_status: 'pending' as const }
                : h
            );
          }
          return [
            ...prev,
            {
              id: backupSlotId,
              show_instance_id: instanceId,
              performer_id: backup.performer_id,
              booking_status: 'pending' as const,
              performance_role: null,
              show_id: showId ?? '',
              show_date: instance?.show_date ?? '',
            },
          ];
        });
      },
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === backupSlotId ? backup : p
          ),
        }));
        setBookingHistory((prev) =>
          prevHistoryRow
            ? prev.map((h) => (h.id === backupSlotId ? prevHistoryRow : h))
            : prev.filter((h) => h.id !== backupSlotId)
        );
      },
      async () =>
        showsService.updateShowInstancePerformer(backupSlotId, {
          performance_role: null,
          booking_status: 'pending',
          position: nextPosition,
        })
    );
  };

  const handleLogConfirmationContact = async (instanceId: string, performerId: string) => {
    const { data, error: contactError } = await contactLogService.sendConfirmationRequest(
      instanceId,
      performerId
    );
    if (contactError) {
      setError(`Failed to log confirmation contact: ${contactError.message}`);
      return;
    }
    if (data) {
      setContactSummaries((prev) => {
        const list = prev[instanceId] ?? [];
        const existing = list.find((cs) => cs.performer_id === performerId);
        const updatedSummary: PerformerContactSummary = {
          performer_id: performerId,
          show_instance_id: instanceId,
          last_contacted_at: data.created_at,
          last_contact_type: data.contact_type,
          last_message_type: data.message_type,
          total_contacts: (existing?.total_contacts ?? 0) + 1,
        };
        return {
          ...prev,
          [instanceId]: existing
            ? list.map((cs) => (cs.performer_id === performerId ? updatedSummary : cs))
            : [...list, updatedSummary],
        };
      });
    }
  };

  const handleCreateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstanceDate || !newInstanceTime || !showId) return;

    try {
      setIsCreatingInstance(true);
      const showDateTime = new Date(`${newInstanceDate}T${newInstanceTime}`).toISOString();
      const { data, error: createError } = await showsService.createShowInstance({
        show_id: showId,
        show_date: showDateTime,
        notes: newInstanceNotes.trim() || undefined,
        ticket_url: newInstanceTicketUrl.trim() || undefined,
      });

      if (createError || !data) {
        setError(createError?.message || 'Failed to create show date');
      } else {
        setInstances((prev) =>
          [...prev, data].sort(
            (a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime()
          )
        );
        setInstancePerformers((prev) => ({ ...prev, [data.id]: [] }));
        setShowCreateInstanceModal(false);
        setNewInstanceDate('');
        setNewInstanceTime('20:00');
        setNewInstanceNotes('');
        setNewInstanceTicketUrl('');
        setError(null);
      }
    } catch {
      setError('Failed to create show date');
    } finally {
      setIsCreatingInstance(false);
    }
  };

  const handleDeleteInstance = async (instanceId: string) => {
    if (!window.confirm('Are you sure you want to delete this show date?')) {
      return;
    }
    const { error: deleteError } = await showsService.deleteShowInstance(instanceId);
    if (deleteError) {
      setError(`Failed to delete show date: ${deleteError.message}`);
      return;
    }
    setInstances((prev) => prev.filter((inst) => inst.id !== instanceId));
    setInstancePerformers((prev) => {
      const next = { ...prev };
      delete next[instanceId];
      return next;
    });
    setBookingHistory((prev) => prev.filter((h) => h.show_instance_id !== instanceId));
  };

  const handleArchiveShow = async () => {
    if (!show) return;
    if (
      !window.confirm(
        `Archive "${show.title}"? You can restore or permanently delete it from Archived Shows.`
      )
    ) {
      return;
    }
    const { error: archiveError } = await showsService.archiveShow(show.id);
    if (archiveError) {
      setError(`Failed to archive show: ${archiveError.message}`);
      return;
    }
    const remaining = allShows.filter((s) => s.id !== show.id);
    if (remaining.length > 0) {
      navigate(`/shows/${remaining[0].id}/manage`);
    } else {
      navigate('/shows/producing');
    }
  };

  const handleSaveSettings = async (updates: {
    default_performer_time: string;
    message_template: string | null;
  }) => {
    if (!show) return;
    const { data, error: updateError } = await showsService.updateShow(show.id, updates);
    if (updateError || !data) {
      setError(updateError?.message || 'Failed to save show settings');
      return;
    }
    setShow(data);
    setAllShows((prev) => prev.map((s) => (s.id === data.id ? data : s)));
    setShowSettingsModal(false);
  };

  const handleSaveTicketUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicketInstance) return;
    const trimmed = ticketUrlInput.trim();
    if (trimmed) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setTicketUrlError('Enter a valid http:// or https:// URL.');
          return;
        }
      } catch {
        setTicketUrlError('Enter a valid http:// or https:// URL.');
        return;
      }
    }

    setTicketUrlError(null);
    setIsSavingTicketUrl(true);
    try {
      const { data, error: updateError } = await showsService.updateShowInstance(
        editingTicketInstance.id,
        { ticket_url: trimmed || null }
      );
      if (updateError) {
        setTicketUrlError(updateError.message || 'Failed to save ticket link');
        return;
      }
      setInstances((prev) =>
        prev.map((inst) =>
          inst.id === editingTicketInstance.id
            ? { ...inst, ticket_url: data?.ticket_url ?? (trimmed || null) }
            : inst
        )
      );
      setEditingTicketInstance(null);
    } finally {
      setIsSavingTicketUrl(false);
    }
  };

  const handleMultiLinePaste = async (
    instanceId: string,
    existingSlot: ShowInstancePerformer | null,
    _targetPosition: number,
    lines: string[]
  ) => {
    if (existingSlot && isTempId(existingSlot.id)) return;

    const currentEntries = instancePerformers[instanceId] ?? [];
    const activeNames = new Set(
      currentEntries
        .filter(
          (p) =>
            p.performance_role !== 'backup' &&
            !isDroppedStatus(p.booking_status) &&
            p.id !== existingSlot?.id
        )
        .map((p) => (p.performer_profile?.stage_name ?? '').trim().toLowerCase())
        .filter(Boolean)
    );

    const seen = new Set<string>();
    const skippedNames: string[] = [];
    const toAddNames: string[] = [];

    for (const raw of lines) {
      const name = raw.trim();
      if (!name) continue;
      const lower = name.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      if (activeNames.has(lower)) {
        skippedNames.push(name);
      } else {
        toAddNames.push(name);
      }
    }

    if (skippedNames.length > 0) {
      setPasteNotice(`Skipped already-scheduled performer(s): ${skippedNames.join(', ')}`);
    } else {
      setPasteNotice(null);
    }

    if (toAddNames.length === 0) return;

    const resolvedPerformers: PerformerProfile[] = [];
    for (const name of toAddNames) {
      const lower = name.toLowerCase();
      const existing = performersCatalog.find(
        (p) => (p.stageName ?? '').trim().toLowerCase() === lower
      );
      if (existing) {
        resolvedPerformers.push(existing);
      } else {
        const created = await resolvePerformerFromSelection({ type: 'new', stageName: name });
        if (!created) return;
        resolvedPerformers.push(created);
      }
    }

    const instance = instances.find((i) => i.id === instanceId);
    const shouldResetFirst = Boolean(existingSlot && isDroppedStatus(existingSlot.booking_status));
    const firstPerformer = existingSlot ? resolvedPerformers[0] : null;
    const appendPerformers = existingSlot ? resolvedPerformers.slice(1) : resolvedPerformers;

    const startPos = getNextAppendPosition(currentEntries, true);
    const nowIso = new Date().toISOString();
    const tempEntries: ShowInstancePerformer[] = appendPerformers.map((perf, idx) => ({
      id: `temp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      show_instance_id: instanceId,
      performer_id: perf.id,
      position: startPos + idx,
      performance_role: null,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      performance_time: defaultPerformerTime,
      invited_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
      performer_profile: toPerformerProfileSummary(perf),
    }));

    const prevEntries = currentEntries;
    const prevHistory = bookingHistory;

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => {
          let list = prev[instanceId] ?? [];
          if (existingSlot && firstPerformer) {
            const nextStatus = shouldResetFirst ? ('pending' as const) : existingSlot.booking_status;
            list = list.map((p) =>
              p.id === existingSlot.id
                ? {
                    ...p,
                    performer_id: firstPerformer.id,
                    booking_status: nextStatus,
                    performer_profile: toPerformerProfileSummary(firstPerformer),
                  }
                : p
            );
          }
          return { ...prev, [instanceId]: [...list, ...tempEntries] };
        });

        setBookingHistory((prev) => {
          let next = prev;
          if (existingSlot && firstPerformer) {
            const nextStatus = shouldResetFirst ? ('pending' as const) : existingSlot.booking_status;
            next = next.map((h) =>
              h.id === existingSlot.id
                ? { ...h, performer_id: firstPerformer.id, booking_status: nextStatus }
                : h
            );
          }
          const addedHistory = tempEntries.map((te) => ({
            id: te.id,
            show_instance_id: instanceId,
            performer_id: te.performer_id,
            booking_status: 'pending' as const,
            performance_role: null,
            show_id: showId ?? '',
            show_date: instance?.show_date ?? '',
          }));
          return [...next, ...addedHistory];
        });
      },
      () => {
        setInstancePerformers((prev) => ({ ...prev, [instanceId]: prevEntries }));
        setBookingHistory(prevHistory);
      },
      async () => {
        if (existingSlot && firstPerformer) {
          const upd = await showsService.updateShowInstancePerformer(
            existingSlot.id,
            shouldResetFirst
              ? { performer_id: firstPerformer.id, booking_status: 'pending' }
              : { performer_id: firstPerformer.id }
          );
          if (upd.error) return { error: upd.error };
        }

        for (const te of tempEntries) {
          const res = await showsService.addPerformerToShowInstance({
            show_instance_id: instanceId,
            performer_id: te.performer_id,
            position: te.position,
            performance_role: null,
            booking_status: 'pending',
            payment_currency: 'USD',
            payment_status: 'unpaid',
            performance_time: defaultPerformerTime,
          });
          if (res.error || !res.data) {
            return { error: res.error ?? { message: 'Failed to add pasted performer' } };
          }
          const savedId = res.data.id;
          setInstancePerformers((prev) => ({
            ...prev,
            [instanceId]: (prev[instanceId] ?? []).map((p) =>
              p.id === te.id ? { ...res.data!, performer_profile: te.performer_profile } : p
            ),
          }));
          setBookingHistory((prev) =>
            prev.map((h) => (h.id === te.id ? { ...h, id: savedId } : h))
          );
        }
        return { error: null };
      }
    );
  };

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim() || !activeOrg) return;

    try {
      setIsCreatingShow(true);
      const { data, error: createError } = await showsService.createShow({
        title: newShowTitle.trim(),
        description: newShowDescription.trim() || undefined,
        org_id: activeOrg.id,
      });

      if (createError || !data) {
        setError(createError?.message || 'Failed to create show');
      } else {
        setAllShows((prev) => [data, ...prev]);
        setShowCreateShowModal(false);
        setNewShowTitle('');
        setNewShowDescription('');
        navigate(`/shows/${data.id}/manage`);
      }
    } catch {
      setError('Failed to create show');
    } finally {
      setIsCreatingShow(false);
    }
  };

  if (isLoading || orgLoading) {
    return (
      <ProtectedRoute>
        <Container fluid className="mt-4 text-center">
          <Spinner animation="border" role="status" />
          <p className="mt-2">Loading show schedule...</p>
        </Container>
      </ProtectedRoute>
    );
  }

  if (!show) {
    return (
      <ProtectedRoute>
        <Container className="mt-4">
          {error ? (
            <Alert variant="danger" data-testid="error-alert">
              {error}{' '}
              <Button variant="link" onClick={() => navigate('/shows')}>
                Back to Shows
              </Button>
            </Alert>
          ) : (
            <Alert variant="warning">
              Show not found.{' '}
              <Button variant="link" onClick={() => navigate('/shows')}>
                Back to Shows
              </Button>
            </Alert>
          )}
        </Container>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Container fluid className="px-3 pb-4">
        <Breadcrumb className="mb-2 small">
          <Breadcrumb.Item
            onClick={() => navigate('/shows')}
            style={{ cursor: 'pointer' }}
            data-testid="breadcrumb-shows"
          >
            Shows
          </Breadcrumb.Item>
          <Breadcrumb.Item active>{show.title}</Breadcrumb.Item>
        </Breadcrumb>

        {error && (
          <Alert
            variant="danger"
            onClose={() => setError(null)}
            dismissible
            data-testid="error-alert"
            className="py-2 small"
          >
            {error}
          </Alert>
        )}

        {pasteNotice && (
          <Alert
            variant="warning"
            onClose={() => setPasteNotice(null)}
            dismissible
            data-testid="paste-notice-alert"
            className="py-2 small"
          >
            {pasteNotice}
          </Alert>
        )}

        <ScheduleSheet
          currentShow={show}
          allShows={allShows}
          instances={instances}
          instancePerformers={instancePerformers}
          performersCatalog={performersCatalog}
          statsMap={statsMap}
          contactSummaries={contactSummaries}
          saveState={saveState}
          onSwitchShow={(nextShowId) => navigate(`/shows/${nextShowId}/manage`)}
          onOpenCreateShow={() => setShowCreateShowModal(true)}
          onArchiveShow={handleArchiveShow}
          onOpenSettings={() => setShowSettingsModal(true)}
          onEditTicketLink={(inst) => {
            setEditingTicketInstance(inst);
            setTicketUrlInput(inst.ticket_url ?? '');
            setTicketUrlError(null);
          }}
          onCopyError={(msg) => setError(msg)}
          onOpenCreateInstance={() => setShowCreateInstanceModal(true)}
          onDeleteInstance={handleDeleteInstance}
          onOpenStatsDrawer={() => setShowStatsDrawer(true)}
          onSelectSlotPerformer={handleSelectSlotPerformer}
          onMultiLinePaste={handleMultiLinePaste}
          onSlotStatusChange={handleSlotStatusChange}
          onSlotTimeChange={handleSlotTimeChange}
          onRemoveSlot={handleRemoveSlot}
          onReorderSlots={handleReorderSlots}
          onAddBackup={handleAddBackup}
          onPromoteBackup={handlePromoteBackup}
          onLogConfirmationContact={handleLogConfirmationContact}
        />

        <PerformerStatsDrawer
          show={showStatsDrawer}
          onHide={() => setShowStatsDrawer(false)}
          performers={performersCatalog}
          bookingHistory={bookingHistory}
          currentShowId={show.id}
          currentShowTitle={show.title}
        />

        {/* Add Show Date Modal */}
        <Modal show={showCreateInstanceModal} onHide={() => setShowCreateInstanceModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Add Show Date</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleCreateInstance}>
            <Modal.Body>
              <Form.Group className="mb-3" controlId="show-instance-date">
                <Form.Label>Show Date *</Form.Label>
                <Form.Control
                  type="date"
                  value={newInstanceDate}
                  onChange={(e) => setNewInstanceDate(e.target.value)}
                  required
                  data-testid="date-input"
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="show-instance-time">
                <Form.Label>Show Time *</Form.Label>
                <Form.Control
                  type="time"
                  value={newInstanceTime}
                  onChange={(e) => setNewInstanceTime(e.target.value)}
                  required
                  data-testid="time-input"
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="show-instance-notes">
                <Form.Label>Notes (Optional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  placeholder="Enter any notes for this show date"
                  value={newInstanceNotes}
                  onChange={(e) => setNewInstanceNotes(e.target.value)}
                  data-testid="notes-input"
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="show-instance-ticket-url">
                <Form.Label>Ticket Link (Optional)</Form.Label>
                <Form.Control
                  type="url"
                  placeholder="https://tickets.example.com/..."
                  value={newInstanceTicketUrl}
                  onChange={(e) => setNewInstanceTicketUrl(e.target.value)}
                  data-testid="ticket-url-input"
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => setShowCreateInstanceModal(false)}
                disabled={isCreatingInstance}
                data-testid="cancel-button"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={isCreatingInstance || !newInstanceDate || !newInstanceTime}
                data-testid="submit-instance-button"
              >
                {isCreatingInstance ? 'Adding...' : 'Add Date'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* Create New Show Modal */}
        <Modal show={showCreateShowModal} onHide={() => setShowCreateShowModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Create New Show</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleCreateShow}>
            <Modal.Body>
              <Form.Group className="mb-3" controlId="new-show-title">
                <Form.Label>Show Title *</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="Enter show title"
                  value={newShowTitle}
                  onChange={(e) => setNewShowTitle(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="new-show-description">
                <Form.Label>Description (Optional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  placeholder="Enter show description"
                  value={newShowDescription}
                  onChange={(e) => setNewShowDescription(e.target.value)}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => setShowCreateShowModal(false)}
                disabled={isCreatingShow}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={isCreatingShow || !newShowTitle.trim()}
              >
                {isCreatingShow ? 'Creating...' : 'Create Show'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        <ShowSettingsModal
          open={showSettingsModal}
          show={show}
          onClose={() => setShowSettingsModal(false)}
          onSave={handleSaveSettings}
        />

        {/* Ticket Link Modal */}
        <Modal show={Boolean(editingTicketInstance)} onHide={() => setEditingTicketInstance(null)}>
          <Modal.Header closeButton>
            <Modal.Title>Ticket Link</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleSaveTicketUrl}>
            <Modal.Body>
              {ticketUrlError && (
                <Alert variant="danger" role="alert" className="py-2 small">
                  {ticketUrlError}
                </Alert>
              )}
              <Form.Group controlId="edit-ticket-url">
                <Form.Label>Ticket URL</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="https://tickets.example.com/..."
                  value={ticketUrlInput}
                  onChange={(e) => setTicketUrlInput(e.target.value)}
                />
                <Form.Text className="text-muted">
                  Leave blank to remove the ticket link for this date.
                </Form.Text>
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => setEditingTicketInstance(null)}
                disabled={isSavingTicketUrl}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={isSavingTicketUrl}>
                {isSavingTicketUrl ? 'Saving...' : 'Save Ticket Link'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
      </Container>
    </ProtectedRoute>
  );
}

export default ManageShow;
