import React, {useState} from 'react';
import {Button, Card} from 'react-bootstrap';
import { FaTrash } from 'react-icons/fa';
import type { ShowInstance } from '~/services/shows-service';
import { showsService } from '~/services/shows-service';
import {EditableList} from "~/routes/shows/manage/components/editable-list";
import { useAuth } from '~/contexts/supabase-auth-context';
import { useRole } from '~/contexts/role-context';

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
  onDelete
}: ShowInstanceCardProps) {
  const { user } = useAuth();
  const { isAdmin } = useRole();
  const [isDeleting, setIsDeleting] = useState(false);

  // User can delete if they own the instance or are an admin
  const canDelete = user && (instance.user_id === user.id || isAdmin);

  const formatDateTime = (dateTimeString: string) => {
    const date = new Date(dateTimeString);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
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