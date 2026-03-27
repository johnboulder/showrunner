import React, { useState, useEffect } from 'react';
import { Form, Button, Alert } from 'react-bootstrap';

interface AddUserFormProps {
  onSubmit: (email: string) => void;
  feedback?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AddUserForm: React.FC<AddUserFormProps> = ({ onSubmit, feedback }) => {
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [prevFeedback, setPrevFeedback] = useState<string | undefined>(feedback);

  // Clear input when feedback changes (indicates successful submission)
  useEffect(() => {
    if (feedback && feedback !== prevFeedback) {
      setEmail('');
      setValidationError(null);
    }
    setPrevFeedback(feedback);
  }, [feedback]);

  const handleSubmit = () => {
    if (!email.trim()) {
      setValidationError('Email is required.');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    setValidationError(null);
    onSubmit(email.trim());
  };

  return (
    <div className="mb-3">
      <Form.Group className="d-flex gap-2 align-items-start">
        <div className="flex-grow-1">
          <Form.Control
            type="email"
            placeholder="Enter email address"
            value={email}
            onChange={e => setEmail(e.target.value)}
            isInvalid={!!validationError}
          />
          {validationError && (
            <Form.Control.Feedback type="invalid">{validationError}</Form.Control.Feedback>
          )}
        </div>
        <Button variant="primary" onClick={handleSubmit}>
          Add Member
        </Button>
      </Form.Group>
      {feedback && (
        <Form.Text className="d-block mt-1 text-muted">{feedback}</Form.Text>
      )}
    </div>
  );
};
