import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Alert, Row, Col } from 'react-bootstrap';
import type { PerformerProfile, CreatePerformerProfile } from '~/services/performer-service';

export interface PerformerEditModalProps {
  open: boolean;
  performer: PerformerProfile | null;
  onClose: () => void;
  onSave: (performerId: string, updates: Partial<CreatePerformerProfile>) => Promise<void> | void;
}

export function PerformerEditModal({
  open,
  performer,
  onClose,
  onSave,
}: PerformerEditModalProps) {
  const [stageName, setStageName] = useState('');
  const [bio, setBio] = useState('');
  const [specialties, setSpecialties] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [instagram, setInstagram] = useState('');
  const [twitter, setTwitter] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open && performer) {
      setStageName(performer.stageName ?? '');
      setBio(performer.bio ?? '');
      setSpecialties((performer.specialties ?? []).join(', '));
      setContactEmail(performer.contactEmail ?? '');
      setContactPhone(performer.contactPhone ?? '');
      setInstagram(performer.socialLinks?.instagram ?? '');
      setTwitter(performer.socialLinks?.twitter ?? '');
      setTiktok(performer.socialLinks?.tiktok ?? '');
      setWebsite(performer.socialLinks?.website ?? '');
      setError(null);
    }
  }, [open, performer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!performer) return;
    const trimmedName = stageName.trim();
    if (!trimmedName) {
      setError('Stage name is required.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      const parsedSpecialties = specialties
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await onSave(performer.id, {
        stageName: trimmedName,
        bio: bio.trim(),
        specialties: parsedSpecialties,
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        socialLinks: {
          ...(instagram.trim() ? { instagram: instagram.trim() } : {}),
          ...(twitter.trim() ? { twitter: twitter.trim() } : {}),
          ...(tiktok.trim() ? { tiktok: tiktok.trim() } : {}),
          ...(website.trim() ? { website: website.trim() } : {}),
        },
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal show={open} onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>Edit Performer</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {error && (
            <Alert variant="danger" role="alert" className="py-2 small">
              {error}
            </Alert>
          )}

          <Form.Group className="mb-3" controlId="edit-performer-stage-name">
            <Form.Label>Stage Name *</Form.Label>
            <Form.Control
              type="text"
              value={stageName}
              onChange={(e) => setStageName(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="edit-performer-bio">
            <Form.Label>Bio</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="edit-performer-specialties">
            <Form.Label>Specialties (comma-separated)</Form.Label>
            <Form.Control
              type="text"
              placeholder="Standup, Crowd Work, Improv"
              value={specialties}
              onChange={(e) => setSpecialties(e.target.value)}
            />
          </Form.Group>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3" controlId="edit-performer-email">
                <Form.Label>Contact Email</Form.Label>
                <Form.Control
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3" controlId="edit-performer-phone">
                <Form.Label>Contact Phone</Form.Label>
                <Form.Control
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              </Form.Group>
            </Col>
          </Row>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-2" controlId="edit-performer-instagram">
                <Form.Label>Instagram</Form.Label>
                <Form.Control
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2" controlId="edit-performer-twitter">
                <Form.Label>Twitter / X</Form.Label>
                <Form.Control
                  type="text"
                  value={twitter}
                  onChange={(e) => setTwitter(e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2" controlId="edit-performer-tiktok">
                <Form.Label>TikTok</Form.Label>
                <Form.Control
                  type="text"
                  value={tiktok}
                  onChange={(e) => setTiktok(e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2" controlId="edit-performer-website">
                <Form.Label>Website</Form.Label>
                <Form.Control
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Performer'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
