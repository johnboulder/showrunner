import React from 'react';
import { Badge } from 'react-bootstrap';
import { FaClock, FaCheck, FaTimes } from 'react-icons/fa';
import { FaCircleInfo } from 'react-icons/fa6';

type BookingStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'completed';

interface PerformerStatusBadgeProps {
  status: BookingStatus;
}

const STATUS_CONFIG: Record<BookingStatus, { label: string; bg: string; Icon: React.ComponentType }> = {
  pending: { label: 'Pending', bg: 'warning', Icon: FaClock },
  confirmed: { label: 'Confirmed', bg: 'success', Icon: FaCheck },
  declined: { label: 'Unavailable', bg: 'danger', Icon: FaTimes },
  cancelled: { label: 'Unavailable', bg: 'danger', Icon: FaTimes },
  completed: { label: 'Completed', bg: 'info', Icon: FaCircleInfo },
};

export function PerformerStatusBadge({ status }: PerformerStatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const { label, bg, Icon } = config;

  return (
    <Badge bg={bg} className="d-inline-flex align-items-center gap-1">
      <Icon />
      {label}
    </Badge>
  );
}
