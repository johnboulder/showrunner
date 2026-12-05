import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
import { computePerformerStatsMap } from './utils/performer-stats';
import { ScheduleSheet } from './components/schedule-sheet';
import { PerformerStatsDrawer } from './components/performer-stats-drawer';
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

function ManageShow() {
  const { showId } = useParams<{ showId: string }>();
  const navigate = useNavigate();
  const { activeOrg } = useOrg();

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

  const statsMap = useMemo(() => computePerformerStatsMap(bookingHistory), [bookingHistory]);

  const loadAllData = useCallback(async () => {
    if (!showId) return;

    try {
      setIsLoading(true);
      const [showsRes, instancesRes, historyRes, performersRes] = await Promise.all([
        showsService.getShows(activeOrg?.id),
        showsService.getShowInstancesWithPerformers(showId),
        showsService.getOrgBookingHistory(activeOrg?.id),
        performerService.listAllPerformers(),
      ]);

      if (showsRes.error) {
        setError(showsRes.error.message);
      } else {
        const showsList = showsRes.data ?? [];
        setAllShows(showsList);
        const currentShow = showsList.find((s) => s.id === showId) ?? null;
        if (!currentShow) {
          setShow(null);
          setError(null);
          return;
        }
        setShow(currentShow);
      }

      if (instancesRes.error) {
        setError(instancesRes.error.message);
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

      if (!historyRes.error && historyRes.data) {
        setBookingHistory(historyRes.data);
      }

      if (!performersRes.error && performersRes.data) {
        setPerformersCatalog(performersRes.data);
      }
    } catch {
      setError('Failed to load show data');
    } finally {
      setIsLoading(false);
    }
  }, [showId, activeOrg?.id]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const applyOptimisticMutation = async (
    mutateLocal: () => void,
    persistAsync: () => Promise<{ error?: any } | void>
  ) => {
    const prevPerformers = instancePerformers;
    const prevHistory = bookingHistory;
    setSaveState('saving');
    setError(null);
    mutateLocal();

    try {
      const result = await persistAsync();
      if (result && result.error) {
        throw new Error(result.error.message || 'Failed to save change');
      }
      setSaveState('saved');
    } catch (err) {
      setInstancePerformers(prevPerformers);
      setBookingHistory(prevHistory);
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
      selection.stageName
    );
    if (createError || !data) {
      setSaveState('error');
      setError(createError?.message || `Failed to create performer "${selection.stageName}"`);
      return null;
    }
    setPerformersCatalog((prev) =>
      prev.some((p) => p.id === data.id) ? prev : [...prev, data].sort((a, b) => (a.stageName ?? '').localeCompare(b.stageName ?? ''))
    );
    return data;
  };

  const handleSelectSlotPerformer = async (
    instanceId: string,
    existingSlot: ShowInstancePerformer | null,
    targetPosition: number,
    selection: PerformerTypeaheadSelection
  ) => {
    const performer = await resolvePerformerFromSelection(selection);
    if (!performer) return;

    const instance = instances.find((i) => i.id === instanceId);
    const currentEntries = instancePerformers[instanceId] ?? [];
    const existingForPerformer = currentEntries.find((p) => p.performer_id === performer.id);

    // Collision-safe reuse: if this performer already has a dropped or backup row on this show_instance,
    // update that row instead of inserting a duplicate that would violate UNIQUE(show_instance_id, performer_id).
    if (existingForPerformer && existingForPerformer.id !== existingSlot?.id) {
      const preservedTime = existingForPerformer.performance_time || DEFAULT_PERFORMANCE_TIME;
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
        async () => {
          if (existingSlot) {
            const rm = await showsService.removePerformerFromShowInstance(existingSlot.id);
            if (rm.error) return rm;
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
      await applyOptimisticMutation(
        () => {
          setInstancePerformers((prev) => ({
            ...prev,
            [instanceId]: (prev[instanceId] ?? []).map((p) =>
              p.id === existingSlot.id
                ? {
                    ...p,
                    performer_id: performer.id,
                    performer_profile: toPerformerProfileSummary(performer),
                  }
                : p
            ),
          }));
          setBookingHistory((prev) =>
            prev.map((h) => (h.id === existingSlot.id ? { ...h, performer_id: performer.id } : h))
          );
        },
        async () =>
          showsService.updateShowInstancePerformer(existingSlot.id, {
            performer_id: performer.id,
          })
      );
      return;
    }

    // Adding a brand-new lineup entry to this show date
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    const optimisticEntry: ShowInstancePerformer = {
      id: tempId,
      show_instance_id: instanceId,
      performer_id: performer.id,
      position: targetPosition,
      performance_role: null,
      booking_status: 'pending',
      payment_currency: 'USD',
      payment_status: 'unpaid',
      performance_time: DEFAULT_PERFORMANCE_TIME,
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
      async () => {
        const res = await showsService.addPerformerToShowInstance({
          show_instance_id: instanceId,
          performer_id: performer.id,
          position: targetPosition,
          performance_role: null,
          booking_status: 'pending',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          performance_time: DEFAULT_PERFORMANCE_TIME,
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
      async () => showsService.updatePerformerBookingStatus(slotId, nextStatus)
    );
  };

  const handleSlotTimeChange = async (
    instanceId: string,
    slotId: string,
    normalizedTime: string
  ) => {
    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === slotId ? { ...p, performance_time: normalizedTime } : p
          ),
        }));
      },
      async () =>
        showsService.updateShowInstancePerformer(slotId, { performance_time: normalizedTime })
    );
  };

  const handleRemoveSlot = async (instanceId: string, slotId: string) => {
    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).filter((p) => p.id !== slotId),
        }));
        setBookingHistory((prev) => prev.filter((h) => h.id !== slotId));
      },
      async () => showsService.removePerformerFromShowInstance(slotId)
    );
  };

  const handleReorderSlots = async (instanceId: string, orderedIds: string[]) => {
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
      async () => showsService.reorderShowInstancePerformers(updates)
    );
  };

  const handleAddBackup = async (instanceId: string, selection: PerformerTypeaheadSelection) => {
    const performer = await resolvePerformerFromSelection(selection);
    if (!performer) return;

    const currentEntries = instancePerformers[instanceId] ?? [];
    const existingForPerformer = currentEntries.find((p) => p.performer_id === performer.id);
    const nextBackupPosition = currentEntries.length;

    if (existingForPerformer) {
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
        async () =>
          showsService.updateShowInstancePerformer(existingForPerformer.id, {
            performance_role: 'backup',
            booking_status: 'pending',
            position: nextBackupPosition,
          })
      );
      return;
    }

    const tempId = `temp-backup-${Date.now()}`;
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
      performance_time: DEFAULT_PERFORMANCE_TIME,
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
      async () => {
        const res = await showsService.addPerformerToShowInstance({
          show_instance_id: instanceId,
          performer_id: performer.id,
          position: nextBackupPosition,
          performance_role: 'backup',
          booking_status: 'pending',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          performance_time: DEFAULT_PERFORMANCE_TIME,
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
    const currentEntries = instancePerformers[instanceId] ?? [];
    const backup = currentEntries.find((p) => p.id === backupSlotId);
    if (!backup) return;
    const lineupCount = currentEntries.filter((p) => p.performance_role !== 'backup').length;
    const instance = instances.find((i) => i.id === instanceId);

    await applyOptimisticMutation(
      () => {
        setInstancePerformers((prev) => ({
          ...prev,
          [instanceId]: (prev[instanceId] ?? []).map((p) =>
            p.id === backupSlotId
              ? { ...p, performance_role: null, booking_status: 'pending' as const, position: lineupCount }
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
      async () =>
        showsService.updateShowInstancePerformer(backupSlotId, {
          performance_role: null,
          booking_status: 'pending',
          position: lineupCount,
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

  if (isLoading) {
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
          <Alert variant="warning">
            Show not found.{' '}
            <Button variant="link" onClick={() => navigate('/shows')}>
              Back to Shows
            </Button>
          </Alert>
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
          onOpenCreateInstance={() => setShowCreateInstanceModal(true)}
          onDeleteInstance={handleDeleteInstance}
          onOpenStatsDrawer={() => setShowStatsDrawer(true)}
          onSelectSlotPerformer={handleSelectSlotPerformer}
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
              <Form.Group className="mb-3">
                <Form.Label>Show Date *</Form.Label>
                <Form.Control
                  type="date"
                  value={newInstanceDate}
                  onChange={(e) => setNewInstanceDate(e.target.value)}
                  required
                  data-testid="date-input"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Show Time *</Form.Label>
                <Form.Control
                  type="time"
                  value={newInstanceTime}
                  onChange={(e) => setNewInstanceTime(e.target.value)}
                  required
                  data-testid="time-input"
                />
              </Form.Group>
              <Form.Group className="mb-3">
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
      </Container>
    </ProtectedRoute>
  );
}

export default ManageShow;
