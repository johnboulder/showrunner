import React, { useState, useEffect } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';
import { FaUserCheck, FaUserPlus } from 'react-icons/fa';
import type { PerformerProfile } from '~/services/performer-service';
import type { FuzzyPerformerMatch } from '../utils/fuzzy-match';

export interface FuzzyMatchItem {
  typedName: string;
  matches: FuzzyPerformerMatch[];
}

export interface FuzzyMatchConfirmModalProps {
  open: boolean;
  items: FuzzyMatchItem[];
  onConfirm: (resolutions: Array<PerformerProfile | null>) => void;
  onCancel: () => void;
}

export function FuzzyMatchConfirmModal({
  open,
  items,
  onConfirm,
  onCancel,
}: FuzzyMatchConfirmModalProps) {
  const [choices, setChoices] = useState<Array<string>>([]);

  useEffect(() => {
    if (open) {
      setChoices(items.map((item) => item.matches[0]?.performer.id ?? 'NEW'));
    }
  }, [open, items]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolutions = items.map((item, idx) => {
      const choice = choices[idx];
      if (!choice || choice === 'NEW') return null;
      return item.matches.find((m) => m.performer.id === choice)?.performer ?? null;
    });
    onConfirm(resolutions);
  };

  return (
    <Modal show={open} onHide={onCancel}>
      <Modal.Header closeButton>
        <Modal.Title>Confirm Performer Match</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <p className="small text-muted mb-3">
            One or more names closely match existing performers. Confirm whether you meant an existing performer or want to create a new profile.
          </p>
          {items.map((item, idx) => {
            const selected = choices[idx] ?? item.matches[0]?.performer.id ?? 'NEW';
            return (
              <div key={`${item.typedName}-${idx}`} className="border rounded p-2 mb-3">
                <div className="fw-semibold mb-2">
                  Typed: &ldquo;{item.typedName}&rdquo;
                </div>
                {item.matches.map((m) => (
                  <Form.Check
                    key={m.performer.id}
                    type="radio"
                    id={`fuzzy-${idx}-${m.performer.id}`}
                    name={`fuzzy-choice-${idx}`}
                    checked={selected === m.performer.id}
                    onChange={() =>
                      setChoices((prev) => prev.map((c, i) => (i === idx ? m.performer.id : c)))
                    }
                    label={
                      <span className="d-inline-flex align-items-center gap-1">
                        <FaUserCheck className="text-success" aria-hidden="true" />
                        Use existing: <strong>{m.performer.stageName}</strong>
                      </span>
                    }
                    className="mb-1"
                  />
                ))}
                <Form.Check
                  type="radio"
                  id={`fuzzy-${idx}-new`}
                  name={`fuzzy-choice-${idx}`}
                  checked={selected === 'NEW'}
                  onChange={() =>
                    setChoices((prev) => prev.map((c, i) => (i === idx ? 'NEW' : c)))
                  }
                  label={
                    <span className="d-inline-flex align-items-center gap-1">
                      <FaUserPlus className="text-primary" aria-hidden="true" />
                      Create new performer &ldquo;{item.typedName}&rdquo;
                    </span>
                  }
                />
              </div>
            );
          })}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit">
            Confirm
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
