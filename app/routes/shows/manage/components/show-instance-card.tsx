import React, {useState} from 'react';
import {Button, Card} from 'react-bootstrap';
import { FaTrash } from 'react-icons/fa';
import type { ShowInstance } from '~/services/shows-service';
import type { PerformerContactSummary } from '~/services/contact-log-service';
import { showsService } from '~/services/shows-service';
import { contactLogService } from '~/services/contact-log-service';
import {EditableList} from "~/routes/shows/manage/components/editable-list";
import { useAuth } from '~/contexts/supabase-auth-context';
import { useRole } from '~/contexts/role-context';
import { PerformerStatusBadge } from './performer-status-badge';

interface ShowInstanceCardProps {
  instance: ShowInstance;
  listItems: string[];
  onListItemsChange: (items: string[]) => void;
  listTimes?: string[];
  onListTimesChange?: (times: string[]) => void;
  isDirty: boolean;
  onDirtyChange: (isDirty: boolean) => void;
  isSaving: boolean;
  onSave: () => void;
  onDiscard?: () => void;
  onDelete?: (instanceId: string) => void;
  contactSummaries?: PerformerContactSummary[];
}

export function ShowInstanceCard({
  instance,
  listItems,
  onListItemsChange,
  listTimes,
  onListTimesChange,
  isDirty,
  onDirtyChange,
  isSaving,
  onSave,
  onDiscard,
  onDelete,
  contactSummaries,
}: ShowInstanceCardProps) {
  const { user } = useAuth();
  const { isAdmin } = useRole();
  const [isDeleting, setIsDeleting] = useState(false);
  // Track performers who have been sent confirmations during this session
  const [sentConfirmations, setSentConfirmations] = useState<Set<string>>(new Set());
  const [sendingConfirmation, setSendingConfirmation] = useState<Set<string>>(new Set());

  // User can delete if they own the instance or are an admin
  const canDelete = user && (instance.created_by === user.id || isAdmin);

  const formatDateTime = (dateTimeString: string) => {
    const date = new Date(dateTimeString);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
  };

  const handleSendConfirmation = async (performerId: string) => {
    setSendingConfirmation(prev => new Set(prev).add(performerId));
    try {
      const { error } = await contactLogService.sendConfirmationRequest(instance.id, performerId);
      if (error) {
        alert(`Failed to send confirmation: ${error.message}`);
      } else {
        setSentConfirmations(prev => new Set(prev).add(performerId));
      }
    } catch {
      alert('Failed to send confirmation');
    } finally {
      setSendingConfirmation(prev => {
        const next = new Set(prev);
        next.delete(performerId);
        return next;
      });
    }
  };


  const handleDelete = async () => {
    if (!canDelete) return;

    if (!confirm('Are you sure you want to delete this show instance?')) {
      return;
    }

    try {
      setIsDeleting(true);
      const { error } = await showsService.deleteShowInstance(instance.id);

      if (error) {
        alert(`Failed to delete show instance: ${error.message}`);
      } else {
        // Notify parent component to refresh the list
        if (onDelete) {
          onDelete(instance.id);
        }
      }
    } catch {
      alert('Failed to delete show instance');
    } finally {
      setIsDeleting(false);
    }
  };

  const { date, time } = formatDateTime(instance.show_date);

  return (
    <Card className="h-100">
      <Card.Body className="d-flex flex-column">
        <div className="mb-3 d-flex justify-content-between align-items-start">
          <div>
            <h5 className="mb-1">{date}</h5>
            <h6 className="text-primary">{time}</h6>
          </div>
          {canDelete && (
            <Button
              variant="link"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting}
              className="text-danger p-0"
              title="Delete show instance"
              data-testid="delete-instance-button"
            >
              <FaTrash />
            </Button>
          )}
        </div>
        {instance.notes && (
          <Card.Text className="text-muted mb-3">
            {instance.notes}
          </Card.Text>
        )}

        <div className="mb-3 flex-grow-1">
          <EditableList
            items={listItems}
            onChange={onListItemsChange}
            onDirtyStateChange={onDirtyChange}
            times={listTimes}
            onTimesChange={onListTimesChange}
          />
        </div>

        {instance.performers && instance.performers.length > 0 && (
          <div className="mb-3" data-testid="performer-badges">
            {instance.performers.map((performer) => {
              const contactSummary = contactSummaries?.find(
                (cs) => cs.performer_id === performer.performer_id
              );
              const hasBeenContacted = !!contactSummary || sentConfirmations.has(performer.performer_id);
              const isSending = sendingConfirmation.has(performer.performer_id);
              return (
                <div key={performer.id} className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                  <span className="text-muted small">
                    {performer.performer_profile?.stage_name ?? `Performer ${performer.performer_id.slice(0, 8)}`}
                  </span>
                  <PerformerStatusBadge status={performer.booking_status} />
                  {contactSummaries !== undefined && (
                    <>
                      {contactSummary ? (
                        <span className="text-muted small">
                          Contacted via {contactSummary.last_contact_type} on {new Date(contactSummary.last_contacted_at!).toLocaleDateString()}
                        </span>
                      ) : !sentConfirmations.has(performer.performer_id) ? (
                        <span className="text-muted small">Not Contacted</span>
                      ) : null}
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => handleSendConfirmation(performer.performer_id)}
                        disabled={isSending}
                      >
                        {hasBeenContacted ? 'Resend Confirmation' : 'Send Confirmation'}
                      </Button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-auto">
          {isDirty && (
            <div className="mb-2 d-flex gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={onSave}
                disabled={isSaving}
                className="flex-grow-1"
                data-testid="save-changes-button"
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={onDiscard}
                disabled={isSaving}
                data-testid="discard-changes-button"
              >
                Discard Changes
              </Button>
            </div>
          )}
        </div>
      </Card.Body>
    </Card>
  );
}