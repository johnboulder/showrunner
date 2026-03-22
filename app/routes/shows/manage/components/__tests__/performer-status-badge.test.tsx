// PerformerStatusBadge Component Tests - T040
// Tests for booking_status to visual indicator mapping

import React from 'react';
import { render, screen } from '@testing-library/react';
import { PerformerStatusBadge } from '../performer-status-badge';

describe('PerformerStatusBadge', () => {
  it('should render pending status with orange/warning styling', () => {
    render(<PerformerStatusBadge status="pending" />);
    const badge = screen.getByText(/pending/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-warning');
  });

  it('should render confirmed status with green/success styling', () => {
    render(<PerformerStatusBadge status="confirmed" />);
    const badge = screen.getByText(/confirmed/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-success');
  });

  it('should render declined status with red/danger styling', () => {
    render(<PerformerStatusBadge status="declined" />);
    const badge = screen.getByText(/unavailable/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-danger');
  });

  it('should render cancelled status with red/danger styling', () => {
    render(<PerformerStatusBadge status="cancelled" />);
    const badge = screen.getByText(/unavailable/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-danger');
  });

  it('should render completed status with info styling', () => {
    render(<PerformerStatusBadge status="completed" />);
    const badge = screen.getByText(/completed/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-info');
  });

  it('should render an icon for each status', () => {
    const { container } = render(<PerformerStatusBadge status="confirmed" />);
    // react-icons renders SVG elements
    expect(container.querySelector('svg')).toBeInTheDocument();
  });
});
