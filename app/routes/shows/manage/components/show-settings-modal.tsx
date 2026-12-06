import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Alert } from 'react-bootstrap';
import type { Show } from '~/services/shows-service';
import { DEFAULT_PERFORMANCE_TIME, normalizePerformanceTime } from '../utils/performance-time';
import { DEFAULT_MESSAGE_TEMPLATE, DEFAULT_BOOKING_MESSAGE_TEMPLATE } from '../utils/message-template';

export interface ShowSettingsModalProps {
  open: boolean;
  show: Show;
  onClose: () => void;
  onSave: (updates: {
    default_performer_time: string;
    address: string | null;
    call_time_offset_minutes: number;
    message_template: string | null;
    booking_message_template: string | null;
  }) => Promise<void> | void;
}

export function ShowSettingsModal({ open, show, onClose, onSave }: ShowSettingsModalProps) {
  const [defaultTime, setDefaultTime] = useState(
    show.default_performer_time || DEFAULT_PERFORMANCE_TIME
  );
  const [address, setAddress] = useState(show.address ?? '');
  const [callTimeOffset, setCallTimeOffset] = useState(
    String(show.call_time_offset_minutes ?? 15)
  );
  const [messageTemplate, setMessageTemplate] = useState(
    show.message_template ?? DEFAULT_MESSAGE_TEMPLATE
  );
  const [bookingMessageTemplate, setBookingMessageTemplate] = useState(
    show.booking_message_template ?? DEFAULT_BOOKING_MESSAGE_TEMPLATE
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDefaultTime(show.default_performer_time || DEFAULT_PERFORMANCE_TIME);
      setAddress(show.address ?? '');
      setCallTimeOffset(String(show.call_time_offset_minutes ?? 15));
      setMessageTemplate(show.message_template ?? DEFAULT_MESSAGE_TEMPLATE);
      setBookingMessageTemplate(show.booking_message_template ?? DEFAULT_BOOKING_MESSAGE_TEMPLATE);
      setValidationError(null);
    }
  }, [
    open,
    show.id,
    show.default_performer_time,
    show.address,
    show.call_time_offset_minutes,
    show.message_template,
    show.booking_message_template,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePerformanceTime(defaultTime);
    if (!normalized) {
      setValidationError('Enter a valid positive duration such as 5m, 10m, or 1h.');
      return;
    }

    const trimmedOffset = callTimeOffset.trim();
    const parsedOffset = Number(trimmedOffset);
    if (trimmedOffset === '' || !Number.isInteger(parsedOffset) || parsedOffset < 0) {
      setValidationError('Enter a valid call time offset (0 or more minutes).');
      return;
    }

    setValidationError(null);
    setIsSaving(true);
    try {
      const trimmedAddress = address.trim();
      const trimmedTemplate = messageTemplate.trim();
      const trimmedBookingTemplate = bookingMessageTemplate.trim();
      await onSave({
        default_performer_time: normalized,
        address: trimmedAddress.length > 0 ? trimmedAddress : null,
        call_time_offset_minutes: parsedOffset,
        message_template: trimmedTemplate.length > 0 ? messageTemplate : null,
        booking_message_template: trimmedBookingTemplate.length > 0 ? bookingMessageTemplate : null,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal show={open} onHide={onClose}>
      <Modal.Header closeButton>
        <Modal.Title>Show Settings</Modal.Title>
      </Modal.Header>
      <Form noValidate onSubmit={handleSubmit}>
        <Modal.Body>
          {validationError && (
            <Alert variant="danger" role="alert" className="py-2 small">
              {validationError}
            </Alert>
          )}

          <Form.Group className="mb-3" controlId="show-settings-default-time">
            <Form.Label>Default Performer Time</Form.Label>
            <Form.Control
              type="text"
              placeholder="e.g. 5m, 10m, 1h"
              value={defaultTime}
              onChange={(e) => setDefaultTime(e.target.value)}
            />
            <Form.Text className="text-muted">
              Applied automatically when adding performers to this show.
            </Form.Text>
          </Form.Group>

          <Form.Group className="mb-3" controlId="show-settings-address">
            <Form.Label>Venue / Address</Form.Label>
            <Form.Control
              type="text"
              placeholder="e.g. 123 Main St, Comedy Club"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="show-settings-call-time">
            <Form.Label>Call Time (minutes before show)</Form.Label>
            <Form.Control
              type="number"
              min={0}
              step={5}
              value={callTimeOffset}
              onChange={(e) => setCallTimeOffset(e.target.value)}
            />
            <Form.Text className="text-muted">
              Defaults to 15 minutes before the show start time.
            </Form.Text>
          </Form.Group>

          <Form.Group className="mb-2" controlId="show-settings-message-template">
            <Form.Label>Group Chat Message Template</Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-2" controlId="show-settings-booking-template">
            <Form.Label>Booking Message Template</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={bookingMessageTemplate}
              onChange={(e) => setBookingMessageTemplate(e.target.value)}
            />
          </Form.Group>

          <div className="bg-light border rounded p-2 small text-muted">
            <div className="fw-semibold text-dark mb-1">Available variables:</div>
            <div><code>[Show]</code> — Show title</div>
            <div><code>[Date]</code> — Date of the show</div>
            <div><code>[Time]</code> — Start time of the show</div>
            <div><code>[Address]</code> — Venue / address from show settings</div>
            <div><code>[CallTime]</code> — Calculated call time before the show</div>
            <div><code>[TicketLink]</code> — Ticket URL for that show date</div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Settings'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
