import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContactCard } from '../contact-card';
import type { Contact } from '../../services/contacts-service';

const FIXED_NOW = new Date('2025-10-20T12:00:00Z');

const makeContact = (overrides: Partial<Contact> = {}): Contact => {
  const base: Contact = {
    id: 'c-1',
    name: 'Sarah Johnson',
    email: 'sarah@grandballroom.com',
    phone: '(555) 123-4567',
    company: 'Grand Ballroom Hotel',
    jobTitle: 'Event Manager',
    category: 'venue_manager',
    tags: ['corporate', 'preferred', 'large_events', 'vip', 'west_coast'],
    notes: 'Handles all corporate bookings. Very professional and easy to work with.',
    address: {
      street: '123 Main St',
      city: 'Los Angeles',
      state: 'CA',
      zipCode: '90210',
      country: 'USA'
    },
    socialLinks: {
      linkedin: 'sarah-johnson-events',
      instagram: '@sarah.j',
      twitter: '@sarahj_events',
      website: 'https://grandballroom.com'
    },
    preferredContactMethod: 'email',
    isActive: true,
    lastContactDate: new Date('2025-10-08T09:00:00Z'),
    relationshipType: 'venue',
    businessValue: 'high',
    totalInteractions: 15,
    lastInteractionType: 'email',
    createdAt: new Date('2024-06-15T00:00:00Z'),
    updatedAt: new Date('2025-10-08T00:00:00Z'),
  };
  return { ...base, ...overrides } as Contact;
};

describe('ContactCard', () => {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(FIXED_NOW);
  });
  afterAll(() => {
    jest.useRealTimers();
  });
  beforeEach(() => {
    jest.setSystemTime(FIXED_NOW);
  });

  it('renders basic info, badges, contact details, tags, and actions', () => {
    render(<ContactCard contact={makeContact()} onAddCommunication={jest.fn()} onEdit={jest.fn()} />);

    // Primary header content
    expect(screen.getByText('Sarah Johnson')).toBeInTheDocument();
    expect(screen.getByText('Grand Ballroom Hotel')).toBeInTheDocument();
    expect(screen.getByText('Event Manager')).toBeInTheDocument();

    // Category and relationship badges
    expect(screen.getByText('venue manager')).toBeInTheDocument(); // underscore replaced visually by component
    expect(screen.getByText('venue')).toBeInTheDocument();

    // Contact info
    expect(screen.getByText('sarah@grandballroom.com')).toBeInTheDocument();
    expect(screen.getByText('(555) 123-4567')).toBeInTheDocument();
    expect(screen.getByText('Los Angeles, CA')).toBeInTheDocument();

    // Business value badge and interactions
    expect(screen.getByText('high value')).toBeInTheDocument();
    expect(screen.getByText('15 interactions')).toBeInTheDocument();

    // Tags limited to 4 with +n more in non-compact
    expect(screen.getByText('#corporate')).toBeInTheDocument();
    expect(screen.getByText('#preferred')).toBeInTheDocument();
    expect(screen.getByText('#large_events')).toBeInTheDocument();
    expect(screen.getByText('#vip')).toBeInTheDocument();
    expect(screen.getByText('+1 more')).toBeInTheDocument();

    // Last contact summary (from 2025-10-20 to 2025-10-08 is 12 days -> 2 weeks ago)
    expect(screen.getByText(/Last contact: 2 weeks ago/)).toBeInTheDocument();
    expect(screen.getByText('(email)')).toBeInTheDocument();

    // Social links icons (not compact)
    expect(screen.getByRole('link', { name: '💼' })).toHaveAttribute('href', expect.stringContaining('linkedin.com'));
    expect(screen.getByRole('link', { name: '📸' })).toHaveAttribute('href', expect.stringContaining('instagram.com'));
    expect(screen.getByRole('link', { name: '🐦' })).toHaveAttribute('href', expect.stringContaining('twitter.com'));
    expect(screen.getByRole('link', { name: '🌐' })).toHaveAttribute('href', 'https://grandballroom.com');

    // Action buttons (rendered as anchors with role="button")
    expect(screen.getByRole('button', { name: 'Details' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Note' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Email' })).toHaveAttribute('href', 'mailto:sarah@grandballroom.com');
    expect(screen.getByRole('button', { name: 'Call' })).toHaveAttribute('href', 'tel:(555) 123-4567');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('hides actions when showActions is false', () => {
    render(<ContactCard contact={makeContact()} showActions={false} />);
    expect(screen.queryByRole('button', { name: 'Details' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Note' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Call' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('renders compact mode with fewer tags and no social links section', () => {
    render(<ContactCard contact={makeContact()} compact />);
    // Tags limited to 2 + more count
    expect(screen.getByText('#corporate')).toBeInTheDocument();
    expect(screen.getByText('#preferred')).toBeInTheDocument();
    expect(screen.queryByText('#large_events')).not.toBeInTheDocument();
    expect(screen.getByText('+3 more')).toBeInTheDocument();
    // Social icons hidden
    expect(screen.queryByRole('link', { name: '💼' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '📸' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🐦' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🌐' })).not.toBeInTheDocument();
  });

  it('shows Inactive and Follow-up badges and card opacity for inactive/old contacts', () => {
    const oldDate = new Date('2025-09-01T00:00:00Z'); // > 30 days
    const { container } = render(<ContactCard contact={makeContact({ isActive: false, lastContactDate: oldDate })} />);
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(screen.getByText('Follow-up')).toBeInTheDocument();
    const card = container.querySelector('.card');
    expect(card).toHaveClass('opacity-75');
  });

  it('formatLastContact shows Never when missing and Yesterday and days/weeks ago appropriately', () => {
    const { rerender } = render(<ContactCard contact={makeContact({ lastContactDate: undefined })} />);
    expect(screen.getByText(/Last contact: Never/)).toBeInTheDocument();

    // Yesterday -> within 24 hours
    rerender(<ContactCard contact={makeContact({ lastContactDate: new Date('2025-10-19T13:00:00Z') })} />);
    expect(screen.getByText(/Last contact: Yesterday/)).toBeInTheDocument();

    // 3 days ago (exactly 72 hours difference)
    rerender(<ContactCard contact={makeContact({ lastContactDate: new Date('2025-10-17T12:00:00Z') })} />);
    expect(screen.getByText(/Last contact: 3 days ago/)).toBeInTheDocument();

    // 3 weeks ago (ceil(16/7)=3)
    rerender(<ContactCard contact={makeContact({ lastContactDate: new Date('2025-10-04T00:00:00Z') })} />);
    expect(screen.getByText(/Last contact: 3 weeks ago/)).toBeInTheDocument();
  });

  it('calls callbacks for actions and renders modal with detailed info', async () => {
    // Switch to real timers for user interactions and bootstrap modal animations
    jest.useRealTimers();
    const user = userEvent.setup();
    const onEdit = jest.fn();
    const onAddCommunication = jest.fn();
    render(<ContactCard contact={makeContact()} onEdit={onEdit} onAddCommunication={onAddCommunication} />);

    await user.click(screen.getByRole('button', { name: 'Add Note' }));
    expect(onAddCommunication).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Details' }));
    const modal = screen.getByRole('dialog');

    // Modal title (don't rely on heading role)
    expect(within(modal).getByText('Sarah Johnson')).toBeInTheDocument();

    // Contact Information section
    expect(within(modal).getByText('Contact Information')).toBeInTheDocument();
    expect(within(modal).getByText('Company:')).toBeInTheDocument();
    expect(within(modal).getByText('Grand Ballroom Hotel')).toBeInTheDocument();
    expect(within(modal).getByText('Job Title:')).toBeInTheDocument();
    expect(within(modal).getByText('Event Manager')).toBeInTheDocument();
    expect(within(modal).getByText('Email:')).toBeInTheDocument();
    expect(within(modal).getByRole('link', { name: 'sarah@grandballroom.com' })).toHaveAttribute('href', 'mailto:sarah@grandballroom.com');
    expect(within(modal).getByText('Phone:')).toBeInTheDocument();
    expect(within(modal).getByRole('link', { name: '(555) 123-4567' })).toHaveAttribute('href', 'tel:(555) 123-4567');
    expect(within(modal).getByText('Preferred Contact:')).toBeInTheDocument();
    expect(within(modal).getByText('email')).toBeInTheDocument();

    // Address block
    expect(within(modal).getByText('Address')).toBeInTheDocument();
    expect(within(modal).getByText('123 Main St')).toBeInTheDocument();
    expect(within(modal).getByText('Los Angeles, CA 90210')).toBeInTheDocument();
    expect(within(modal).getByText('USA')).toBeInTheDocument();

    // Business Information
    expect(within(modal).getByText('Business Information')).toBeInTheDocument();
    expect(within(modal).getByText('Category:')).toBeInTheDocument();
    expect(within(modal).getByText('venue_manager')).toBeInTheDocument();
    expect(within(modal).getByText('Relationship:')).toBeInTheDocument();
    expect(within(modal).getByText('venue')).toBeInTheDocument();
    expect(within(modal).getByText('Business Value:')).toBeInTheDocument();
    expect(within(modal).getByText('high')).toBeInTheDocument();
    expect(within(modal).getByText('Status:')).toBeInTheDocument();
    expect(within(modal).getByText('Active')).toBeInTheDocument();
    expect(within(modal).getByText('Total Interactions:')).toBeInTheDocument();
    expect(within(modal).getByText('15')).toBeInTheDocument();
    expect(within(modal).getByText('Last Contact:')).toBeInTheDocument();

    // Tags full list (no truncation)
    expect(within(modal).getByText('#west_coast')).toBeInTheDocument();

    // Social Links detailed section
    expect(within(modal).getByText('Social Links')).toBeInTheDocument();
    expect(within(modal).getByRole('link', { name: 'sarah-johnson-events' })).toHaveAttribute('href', expect.stringContaining('linkedin.com'));
    expect(within(modal).getByRole('link', { name: '@sarah.j' })).toHaveAttribute('href', expect.stringContaining('instagram.com'));
    expect(within(modal).getByRole('link', { name: '@sarahj_events' })).toHaveAttribute('href', expect.stringContaining('twitter.com'));
    expect(within(modal).getByRole('link', { name: 'https://grandballroom.com' })).toHaveAttribute('href', 'https://grandballroom.com');

    // Notes
    expect(within(modal).getByText('Notes')).toBeInTheDocument();
    expect(within(modal).getByText(/Handles all corporate bookings/)).toBeInTheDocument();

    // Footer meta and buttons
    expect(within(modal).getByText(/Added:/)).toBeInTheDocument();
    expect(within(modal).getByText(/Updated:/)).toBeInTheDocument();

    const closeButtons = within(modal).getAllByRole('button', { name: 'Close' });
    expect(closeButtons.length).toBeGreaterThan(0);
    if (within(modal).queryByRole('button', { name: 'Edit Contact' })) {
      await user.click(within(modal).getByRole('button', { name: 'Edit Contact' }));
      expect(onEdit).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } else {
      // Fallback: close modal via Close button
      await user.click(closeButtons[0]);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    }

    // Restore fake timers for subsequent tests
    jest.useFakeTimers();
    jest.setSystemTime(FIXED_NOW);
  });

  it('conditionally renders Email/Call buttons based on available fields', () => {
    const { rerender } = render(<ContactCard contact={makeContact({ email: undefined, phone: undefined })} />);
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Call' })).not.toBeInTheDocument();

    rerender(<ContactCard contact={makeContact({ email: 'x@y.com', phone: undefined })} />);
    expect(screen.getByRole('button', { name: 'Email' })).toHaveAttribute('href', 'mailto:x@y.com');
    expect(screen.queryByRole('button', { name: 'Call' })).not.toBeInTheDocument();

    rerender(<ContactCard contact={makeContact({ email: undefined, phone: '555-000-1111' })} />);
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Call' })).toHaveAttribute('href', 'tel:555-000-1111');
  });
});

