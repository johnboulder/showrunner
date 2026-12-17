import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Button, Modal, Form, Alert, Spinner, Breadcrumb } from 'react-bootstrap';
import { ProtectedRoute } from '../../../components/protected-route';
import { useOrg } from '~/contexts/org-context';
import { useAuth } from '~/contexts/supabase-auth-context';
import { useRole } from '~/contexts/role-context';
import {
  showsService,
  getShowPermissions,
  type Show,
  type ShowInstance,
  type ShowInstancePerformer,
  type BookingHistoryRow,
  type ShowRole,
  type ShowShare,
  type ShareableUser,
  type ShowToBookPerformer,
} from '~/services/shows-service';
import {
  performerService,
  type PerformerProfile,
  type CreatePerformerProfile,
} from '~/services/performer-service';
import { contactLogService, type PerformerContactSummary } from '~/services/contact-log-service';
import { DEFAULT_PERFORMANCE_TIME } from './utils/performance-time';
import { computePerformerStatsMap, isDroppedStatus } from './utils/performer-stats';
import { findFuzzyPerformerMatches } from './utils/fuzzy-match';
import { ScheduleSheet } from './components/schedule-sheet';
import { PerformerStatsDrawer } from './components/performer-stats-drawer';
import { ShowSettingsModal } from './components/show-settings-modal';
import { ShowShareModal } from './components/show-share-modal';
import {
  FuzzyMatchConfirmModal,
  type FuzzyMatchItem,
} from './components/fuzzy-match-confirm-modal';
import { PerformerEditModal } from './components/performer-edit-modal';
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
  const { user } = useAuth();
  const { isAdmin } = useRole();

  const [show, setShow] = useState<Show | null>(null);
  const [allShows, setAllShows] = useState<Show[]>([]);
  const [instances, setInstances] = useState<ShowInstance[]>([]);
  const [instancePerformers, setInstancePerformers] = useState<Record<string, ShowInstancePerformer[]>>({});
  const [bookingHistory, setBookingHistory] = useState<BookingHistoryRow[]>([]);
  const [performersCatalog, setPerformersCatalog] = useState<PerformerProfile[]>([]);
  const [contactSummaries, setContactSummaries] = useState<Record<string, PerformerContactSummary[]>>({});
  const [toBookPerformers, setToBookPerformers] = useState<ShowToBookPerformer[]>([]);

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

  // Collaboration & Sharing
  const [showShares, setShowShares] = useState<ShowShare[]>([]);
  const [shareableUsers, setShareableUsers] = useState<ShareableUser[]>([]);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isLoadingShares, setIsLoadingShares] = useState(false);

  // Inline Date Editing
  const [editingDateInstanceId, setEditingDateInstanceId] = useState<string | null>(null);

  // Fuzzy Performer Confirmation
  const [fuzzyModalItems, setFuzzyModalItems] = useState<FuzzyMatchItem[] | null>(null);
  const fuzzyResolverRef = useRef<((res: Array<PerformerProfile | null> | null) => void) | null>(null);

  // Performer Edit Modal
  const [editingPerformer, setEditingPerformer] = useState<PerformerProfile | null>(null);

  const userShowRole: ShowRole | null = useMemo(() => {
    if (!show) return null;
    if (isAdmin || show.created_by === user?.id) return 'owner';
    const match = showShares.find((s) => s.user_id === user?.id);
    return match?.role ?? 'viewer';
  }, [show, isAdmin, user?.id, showShares]);

  const permissions = useMemo(() => getShowPermissions(userShowRole), [userShowRole]);

  const defaultPerformerTime = show?.default_performer_time || DEFAULT_PERFORMANCE_TIME;

  const statsMap = useMemo(() => computePerformerStatsMap(bookingHistory), [bookingHistory]);

  const loadAllData = useCallback(async () => {
    if (!showId || orgLoading) return;

    try {
      setIsLoading(true);
      setError(null);
      setSaveState('idle');

      const [showsRes, instancesRes, historyRes, performersRes, sharesRes, toBookRes] = await Promise.all([
        showsService.getShows(activeOrg?.id),
        showsService.getShowInstancesWithPerformers(showId),
        showsService.getOrgBookingHistory(activeOrg?.id),
        performerService.listAllPerformers(),
        Promise.resolve(showsService.getShowShares?.(showId)).catch(() => ({ data: [], error: null })),
        Promise.resolve(showsService.getToBookPerformers?.(showId)).catch(() => ({ data: [], error: null })),
      ]);

      if (toBookRes && !toBookRes.error && toBookRes.data) {
        setToBookPerformers(toBookRes.data);
      } else {
        setToBookPerformers([]);
      }

      if (sharesRes && !sharesRes.error && sharesRes.data) {
        setShowShares(sharesRes.data);
      } else {
        setShowShares([]);
      }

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

  const promptFuzzyMatches = (items: FuzzyMatchItem[]): Promise<Array<PerformerProfile | null> | null> => {
    return new Promise((resolve) => {
      fuzzyResolverRef.current = resolve;
      setFuzzyModalItems(items);
    });
  };

  const resolveBatchPerformerNames = async (names: string[]): Promise<PerformerProfile[] | null> => {
    const exactOrNull: Array<{ name: string; performer: PerformerProfile | null; fuzzyIdx: number }> = [];
    const fuzzyItems: FuzzyMatchItem[] = [];

    for (const name of names) {
      const lower = name.trim().toLowerCase();
      const exact = performersCatalog.find((p) => (p.stageName ?? '').trim().toLowerCase() === lower);
      if (exact) {
        exactOrNull.push({ name, performer: exact, fuzzyIdx: -1 });
      } else {
        const matches = findFuzzyPerformerMatches(name, performersCatalog);
        if (matches.length > 0) {
          const fuzzyIdx = fuzzyItems.length;
          fuzzyItems.push({ typedName: name, matches });
          exactOrNull.push({ name, performer: null, fuzzyIdx });
        } else {
          exactOrNull.push({ name, performer: null, fuzzyIdx: -1 });
        }
      }
    }

    let fuzzyResolutions: Array<PerformerProfile | null> = [];
    if (fuzzyItems.length > 0) {
      const confirmed = await promptFuzzyMatches(fuzzyItems);
      if (confirmed === null) {
        return null;
      }
      fuzzyResolutions = confirmed;
    }

    const resolved: PerformerProfile[] = [];
    for (const entry of exactOrNull) {
      if (entry.performer) {
        resolved.push(entry.performer);
        continue;
      }
      if (entry.fuzzyIdx >= 0 && fuzzyResolutions[entry.fuzzyIdx]) {
        resolved.push(fuzzyResolutions[entry.fuzzyIdx]!);
        continue;
      }
      const { data, error: createError } = await performerService.findOrCreatePerformerByName(
        entry.name,
        null
      );
      if (createError || !data) {
        setSaveState('error');
        setError(createError?.message || `Failed to create performer "${entry.name}"`);
        return null;
      }
      setPerformersCatalog((prev) =>
        prev.some((p) => p.id === data.id)
          ? prev
          : [...prev, data].sort((a, b) => (a.stageName ?? '').localeCompare(b.stageName ?? ''))
      );
      resolved.push(data);
    }

    return resolved;
  };

  const resolvePerformerFromSelection = async (
    selection: PerformerTypeaheadSelection
  ): Promise<PerformerProfile | null> => {
    if (selection.type === 'existing') {
      return selection.performer;
    }
    const batch = await resolveBatchPerformerNames([selection.stageName]);
    if (!batch || batch.length === 0) return null;
    return batch[0];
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

  const handleAddToBookPerformer = async (selection: PerformerTypeaheadSelection) => {
    if (!show) return;
    const performer = await resolvePerformerFromSelection(selection);
    if (!performer) return;

    if (toBookPerformers.some((item) => item.performer_id === performer.id)) {
      return;
    }

    const prevList = toBookPerformers;
    const nextPos = toBookPerformers.reduce((max, item) => Math.max(max, item.position), -1) + 1;
    const tempId = `temp-tobook-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticRow: ShowToBookPerformer = {
      id: tempId,
      show_id: show.id,
      performer_id: performer.id,
      position: nextPos,
      created_at: new Date().toISOString(),
      performer_profile: toPerformerProfileSummary(performer),
    };

    await applyOptimisticMutation(
      () => {
        setToBookPerformers((prev) => [...prev, optimisticRow]);
      },
      () => {
        setToBookPerformers(prevList);
      },
      async () => {
        const { data, error: addErr } = await showsService.addToBookPerformer(
          show.id,
          performer.id,
          nextPos
        );
        if (addErr || !data) {
          return { error: addErr || { message: 'Failed to add performer to To Book' } };
        }
        setToBookPerformers((prev) => prev.map((item) => (item.id === tempId ? data : item)));
        return { error: null };
      }
    );
  };

  const handleRemoveToBookPerformer = async (id: string) => {
    if (isTempId(id)) return;
    const prevList = toBookPerformers;

    await applyOptimisticMutation(
      () => {
        setToBookPerformers((prev) => prev.filter((item) => item.id !== id));
      },
      () => {
        setToBookPerformers(prevList);
      },
      async () => showsService.removeToBookPerformer(id)
    );
  };

  const handleReorderToBookPerformers = async (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= toBookPerformers.length ||
      toIndex >= toBookPerformers.length
    ) {
      return;
    }

    const prevList = toBookPerformers;
    const nextList = [...toBookPerformers];
    const [moved] = nextList.splice(fromIndex, 1);
    nextList.splice(toIndex, 0, moved);
    const reordered = nextList.map((item, idx) => ({ ...item, position: idx }));

    await applyOptimisticMutation(
      () => {
        setToBookPerformers(reordered);
      },
      () => {
        setToBookPerformers(prevList);
      },
      async () =>
        showsService.reorderToBookPerformers(
          reordered
            .filter((item) => !isTempId(item.id))
            .map((item) => ({ id: item.id, position: item.position }))
        )
    );
  };

  const handleMoveSlotBetweenInstances = async (
    sourceInstanceId: string,
    sourceSlotId: string,
    targetInstanceId: string,
    targetPosition: number
  ) => {
    if (!show) return;
    if (isTempId(sourceSlotId) || sourceInstanceId === targetInstanceId) return;

    const sourceEntries = instancePerformers[sourceInstanceId] ?? [];
    const targetEntries = instancePerformers[targetInstanceId] ?? [];
    const sourceSlot = sourceEntries.find((p) => p.id === sourceSlotId);
    if (!sourceSlot) return;

    const isAlreadyActiveOnTarget = targetEntries.some(
      (p) =>
        p.performer_id === sourceSlot.performer_id &&
        p.performance_role !== 'backup' &&
        !isDroppedStatus(p.booking_status)
    );
    if (isAlreadyActiveOnTarget) {
      const stageName = sourceSlot.performer_profile?.stage_name || 'Performer';
      setError(`${stageName} is already on this date's lineup.`);
      return;
    }

    const prevSource = sourceEntries;
    const prevTarget = targetEntries;
    const prevHistory = bookingHistory;

    const targetLineup = targetEntries
      .filter((p) => p.performance_role !== 'backup')
      .sort((a, b) => a.position - b.position);
    const targetBackups = targetEntries.filter((p) => p.performance_role === 'backup');
    const clampedPosition = Math.max(0, Math.min(targetPosition, targetLineup.length));

    const tempId = `temp-move-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const performanceTime = sourceSlot.performance_time || defaultPerformerTime;
    const insertedEntry: ShowInstancePerformer = {
      id: tempId,
      show_instance_id: targetInstanceId,
      performer_id: sourceSlot.performer_id,
      position: clampedPosition,
      performance_role: null,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      performance_time: performanceTime,
      invited_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      performer_profile: sourceSlot.performer_profile,
    };

    const nextTargetLineup = [...targetLineup];
    nextTargetLineup.splice(clampedPosition, 0, insertedEntry);
    const compactedTarget = [
      ...nextTargetLineup.map((p, idx) => ({ ...p, position: idx })),
      ...targetBackups,
    ];
    const compactedSource = compactLineupPositions(
      sourceEntries.filter((p) => p.id !== sourceSlotId)
    );
    const targetInstObj = instances.find((i) => i.id === targetInstanceId);

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [sourceInstanceId]: compactedSource,
          [targetInstanceId]: compactedTarget,
        }));
        setBookingHistory((prev) => [
          ...prev.filter((h) => h.id !== sourceSlotId),
          {
            id: tempId,
            show_instance_id: targetInstanceId,
            performer_id: sourceSlot.performer_id,
            booking_status: 'pending',
            performance_role: null,
            show_id: show.id,
            show_date: targetInstObj?.show_date ?? '',
          },
        ]);
      },
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [sourceInstanceId]: prevSource,
          [targetInstanceId]: prevTarget,
        }));
        setBookingHistory(prevHistory);
      },
      async () => {
        const { data: added, error: addErr } = await showsService.addPerformerToShowInstance({
          show_instance_id: targetInstanceId,
          performer_id: sourceSlot.performer_id,
          position: clampedPosition,
          booking_status: 'pending',
          performance_time: performanceTime,
        });
        if (addErr || !added) {
          return { error: addErr || { message: 'Failed to move performer' } };
        }

        setInstancePerformers((prev) => ({
          ...prev,
          [targetInstanceId]: (prev[targetInstanceId] ?? []).map((p) =>
            p.id === tempId ? { ...p, id: added.id } : p
          ),
        }));
        setBookingHistory((prev) =>
          prev.map((h) => (h.id === tempId ? { ...h, id: added.id } : h))
        );

        if (nextTargetLineup.length > 1 && clampedPosition < nextTargetLineup.length - 1) {
          const reorderUpdates = nextTargetLineup.map((p, idx) => ({
            id: p.id === tempId ? added.id : p.id,
            position: idx,
          }));
          const { error: reorderErr } = await showsService.reorderShowInstancePerformers(reorderUpdates);
          if (reorderErr) {
            return { error: reorderErr };
          }
        }

        const { error: removeErr } = await showsService.removePerformerFromShowInstance(sourceSlotId);
        if (removeErr) {
          void loadAllData();
          return { error: removeErr };
        }
        return { error: null };
      }
    );
  };

  const handleDropToBookPerformer = async (
    item: ShowToBookPerformer,
    targetInstanceId: string,
    targetPosition: number
  ) => {
    if (!show || isTempId(item.id)) return;
    const targetEntries = instancePerformers[targetInstanceId] ?? [];
    const isAlreadyActive = targetEntries.some(
      (p) =>
        p.performer_id === item.performer_id &&
        p.performance_role !== 'backup' &&
        !isDroppedStatus(p.booking_status)
    );
    if (isAlreadyActive) {
      const stageName = item.performer_profile?.stage_name || 'Performer';
      setError(`${stageName} is already on this date's lineup.`);
      return;
    }

    const prevTarget = targetEntries;
    const prevToBook = toBookPerformers;
    const prevHistory = bookingHistory;

    const targetLineup = targetEntries
      .filter((p) => p.performance_role !== 'backup')
      .sort((a, b) => a.position - b.position);
    const targetBackups = targetEntries.filter((p) => p.performance_role === 'backup');
    const clampedPosition = Math.max(0, Math.min(targetPosition, targetLineup.length));

    const tempId = `temp-tobook-drop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const insertedEntry: ShowInstancePerformer = {
      id: tempId,
      show_instance_id: targetInstanceId,
      performer_id: item.performer_id,
      position: clampedPosition,
      performance_role: null,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      performance_time: defaultPerformerTime,
      invited_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      performer_profile: item.performer_profile
        ? {
            id: item.performer_profile.id,
            user_id: item.performer_profile.user_id ?? '',
            stage_name: item.performer_profile.stage_name ?? 'Unnamed Performer',
            bio: item.performer_profile.bio,
            specialties: item.performer_profile.specialties,
            profile_image_url: item.performer_profile.profile_image_url,
          }
        : undefined,
    };

    const nextTargetLineup = [...targetLineup];
    nextTargetLineup.splice(clampedPosition, 0, insertedEntry);
    const compactedTarget = [
      ...nextTargetLineup.map((p, idx) => ({ ...p, position: idx })),
      ...targetBackups,
    ];
    const targetInstObj = instances.find((i) => i.id === targetInstanceId);

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [targetInstanceId]: compactedTarget,
        }));
        setToBookPerformers((prev) => prev.filter((tb) => tb.id !== item.id));
        setBookingHistory((prev) => [
          ...prev,
          {
            id: tempId,
            show_instance_id: targetInstanceId,
            performer_id: item.performer_id,
            booking_status: 'pending',
            performance_role: null,
            show_id: show.id,
            show_date: targetInstObj?.show_date ?? '',
          },
        ]);
      },
      () => {
        setInstancePerformers((prev) => ({ ...prev, [targetInstanceId]: prevTarget }));
        setToBookPerformers(prevToBook);
        setBookingHistory(prevHistory);
      },
      async () => {
        const { data: added, error: addErr } = await showsService.addPerformerToShowInstance({
          show_instance_id: targetInstanceId,
          performer_id: item.performer_id,
          position: clampedPosition,
          booking_status: 'pending',
          performance_time: defaultPerformerTime,
        });
        if (addErr || !added) {
          return { error: addErr || { message: 'Failed to add performer to show date' } };
        }

        setInstancePerformers((prev) => ({
          ...prev,
          [targetInstanceId]: (prev[targetInstanceId] ?? []).map((p) =>
            p.id === tempId ? { ...p, id: added.id } : p
          ),
        }));
        setBookingHistory((prev) =>
          prev.map((h) => (h.id === tempId ? { ...h, id: added.id } : h))
        );

        if (nextTargetLineup.length > 1 && clampedPosition < nextTargetLineup.length - 1) {
          const reorderUpdates = nextTargetLineup.map((p, idx) => ({
            id: p.id === tempId ? added.id : p.id,
            position: idx,
          }));
          const { error: reorderErr } = await showsService.reorderShowInstancePerformers(reorderUpdates);
          if (reorderErr) {
            return { error: reorderErr };
          }
        }

        const { error: removeErr } = await showsService.removeToBookPerformer(item.id);
        if (removeErr) {
          return { error: removeErr };
        }
        return { error: null };
      }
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
    address: string | null;
    call_time_offset_minutes: number;
    message_template: string | null;
    booking_message_template: string | null;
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

  const handleOpenShareModal = async () => {
    if (!show) return;
    setShowShareModal(true);
    setIsLoadingShares(true);
    try {
      const [sharesRes, usersRes] = await Promise.all([
        showsService.getShowShares(show.id),
        showsService.getShareableOrgUsers(show.org_id),
      ]);
      if (sharesRes.data) setShowShares(sharesRes.data);
      if (usersRes.data) setShareableUsers(usersRes.data);
    } finally {
      setIsLoadingShares(false);
    }
  };

  const handleShareByEmail = async (email: string, role: 'admin' | 'editor' | 'viewer') => {
    if (!show) return;
    const { data, error: shareErr } = await showsService.shareShowByEmail(show.id, email, role);
    if (shareErr || !data) {
      throw new Error(shareErr?.message || 'Failed to share show');
    }
    setShowShares((prev) => {
      const exists = prev.some((s) => s.id === data.id);
      return exists ? prev.map((s) => (s.id === data.id ? data : s)) : [...prev, data];
    });
  };

  const handleUpdateShareRole = async (shareId: string, role: 'admin' | 'editor' | 'viewer') => {
    const { error: updErr } = await showsService.updateShowShareRole(shareId, role);
    if (updErr) {
      setError(updErr.message || 'Failed to update collaborator role');
      return;
    }
    setShowShares((prev) => prev.map((s) => (s.id === shareId ? { ...s, role } : s)));
  };

  const handleRemoveShare = async (shareId: string) => {
    const { error: rmErr } = await showsService.removeShowShare(shareId);
    if (rmErr) {
      setError(rmErr.message || 'Failed to remove collaborator');
      return;
    }
    setShowShares((prev) => prev.filter((s) => s.id !== shareId));
  };

  const handleCreateInlineInstance = async (isoDate: string, performerLines?: string[]) => {
    if (!showId) return;
    const { data, error: createError } = await showsService.createShowInstance({
      show_id: showId,
      show_date: isoDate,
    });
    if (createError || !data) {
      setError(createError?.message || 'Failed to create show date');
      return;
    }
    setInstances((prev) =>
      [...prev, data].sort((a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime())
    );
    setInstancePerformers((prev) => ({ ...prev, [data.id]: [] }));
    if (performerLines && performerLines.length > 0) {
      await handleMultiLinePaste(data.id, null, 0, performerLines);
    }
  };

  const handleDuplicateInstance = async (sourceInstanceId: string) => {
    const source = instances.find((i) => i.id === sourceInstanceId);
    if (!source) return;
    const lastDateMs = instances.reduce(
      (max, inst) => Math.max(max, new Date(inst.show_date).getTime()),
      new Date(source.show_date).getTime()
    );
    const nextDate = new Date(lastDateMs + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error: dupError } = await showsService.duplicateShowInstance(
      sourceInstanceId,
      nextDate
    );
    if (dupError || !data) {
      setError(dupError?.message || 'Failed to duplicate show date');
      return;
    }
    setInstances((prev) =>
      [...prev, data].sort((a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime())
    );
    setInstancePerformers((prev) => ({ ...prev, [data.id]: data.performers ?? [] }));
    setEditingDateInstanceId(data.id);
  };

  const handleUpdateInstanceDate = async (instanceId: string, newIsoDate: string) => {
    const { data, error: updError } = await showsService.updateShowInstance(instanceId, {
      show_date: newIsoDate,
    });
    if (updError) {
      setError(updError.message || 'Failed to update show date');
      return;
    }
    setInstances((prev) =>
      prev
        .map((inst) =>
          inst.id === instanceId ? { ...inst, show_date: data?.show_date ?? newIsoDate } : inst
        )
        .sort((a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime())
    );
    setEditingDateInstanceId(null);
  };

  const handleSavePerformerEdit = async (
    performerId: string,
    updates: Partial<CreatePerformerProfile>
  ) => {
    const { data, error: updError } = await performerService.updatePerformerById(
      performerId,
      updates
    );
    if (updError || !data) {
      setError(updError?.message || 'Failed to update performer');
      return;
    }
    setPerformersCatalog((prev) =>
      prev
        .map((p) => (p.id === performerId ? data : p))
        .sort((a, b) => (a.stageName ?? '').localeCompare(b.stageName ?? ''))
    );
    setInstancePerformers((prev) => {
      const next: Record<string, ShowInstancePerformer[]> = {};
      for (const [instId, list] of Object.entries(prev)) {
        next[instId] = list.map((entry) =>
          entry.performer_id === performerId
            ? { ...entry, performer_profile: toPerformerProfileSummary(data) }
            : entry
        );
      }
      return next;
    });
    setEditingPerformer(null);
  };

  const handleDeletePerformer = async (performer: PerformerProfile) => {
    const label = performer.stageName || 'this performer';
    if (
      !window.confirm(
        `Delete "${label}" from the performer catalog? This will also remove their lineup entries and booking history.`
      )
    ) {
      return;
    }
    const { error: delError } = await performerService.deletePerformerById(performer.id);
    if (delError) {
      setError(delError.message || 'Failed to delete performer');
      return;
    }
    setPerformersCatalog((prev) => prev.filter((p) => p.id !== performer.id));
    setInstancePerformers((prev) => {
      const next: Record<string, ShowInstancePerformer[]> = {};
      for (const [instId, list] of Object.entries(prev)) {
        next[instId] = list.filter((entry) => entry.performer_id !== performer.id);
      }
      return next;
    });
    setBookingHistory((prev) => prev.filter((h) => h.performer_id !== performer.id));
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

    const resolvedPerformers = await resolveBatchPerformerNames(toAddNames);
    if (!resolvedPerformers || resolvedPerformers.length === 0) return;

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
    if (!newShowTitle.trim()) return;
    if (!activeOrg) {
      setError('No active organization found for your account. Please refresh or contact support.');
      setShowCreateShowModal(false);
      return;
    }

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
          onOpenShareModal={handleOpenShareModal}
          onEditTicketLink={(inst) => {
            setEditingTicketInstance(inst);
            setTicketUrlInput(inst.ticket_url ?? '');
            setTicketUrlError(null);
          }}
          onCopyError={(msg) => setError(msg)}
          onOpenCreateInstance={() => setShowCreateInstanceModal(true)}
          onCreateInlineInstance={handleCreateInlineInstance}
          onDuplicateInstance={handleDuplicateInstance}
          onUpdateInstanceDate={handleUpdateInstanceDate}
          editingDateInstanceId={editingDateInstanceId}
          onStartEditDate={(id) => setEditingDateInstanceId(id)}
          onCancelEditDate={() => setEditingDateInstanceId(null)}
          permissions={permissions}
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
          toBookPerformers={toBookPerformers}
          onAddToBookPerformer={handleAddToBookPerformer}
          onRemoveToBookPerformer={handleRemoveToBookPerformer}
          onReorderToBookPerformers={handleReorderToBookPerformers}
          onMoveSlotBetweenInstances={handleMoveSlotBetweenInstances}
          onDropToBookPerformer={handleDropToBookPerformer}
        />

        <PerformerStatsDrawer
          show={showStatsDrawer}
          onHide={() => setShowStatsDrawer(false)}
          performers={performersCatalog}
          bookingHistory={bookingHistory}
          currentShowId={show.id}
          currentShowTitle={show.title}
          canEditPerformers={permissions.canManageLineup}
          onEditPerformer={(perf) => setEditingPerformer(perf)}
          onDeletePerformer={handleDeletePerformer}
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

        <ShowShareModal
          open={showShareModal}
          showTitle={show.title}
          shares={showShares}
          shareableUsers={shareableUsers}
          isLoading={isLoadingShares}
          onClose={() => setShowShareModal(false)}
          onShareByEmail={handleShareByEmail}
          onUpdateRole={handleUpdateShareRole}
          onRemoveShare={handleRemoveShare}
        />

        <FuzzyMatchConfirmModal
          open={Boolean(fuzzyModalItems)}
          items={fuzzyModalItems ?? []}
          onConfirm={(resolutions) => {
            const resolver = fuzzyResolverRef.current;
            fuzzyResolverRef.current = null;
            setFuzzyModalItems(null);
            resolver?.(resolutions);
          }}
          onCancel={() => {
            const resolver = fuzzyResolverRef.current;
            fuzzyResolverRef.current = null;
            setFuzzyModalItems(null);
            resolver?.(null);
          }}
        />

        <PerformerEditModal
          open={Boolean(editingPerformer)}
          performer={editingPerformer}
          onClose={() => setEditingPerformer(null)}
          onSave={handleSavePerformerEdit}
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
