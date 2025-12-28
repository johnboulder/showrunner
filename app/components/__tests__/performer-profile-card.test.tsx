import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PerformerProfileCard } from '../performer-profile-card';
import type { PerformerProfile } from '../../services/performer-service';

const makePerformer = (overrides: Partial<PerformerProfile> = {}): PerformerProfile => {
  const base: PerformerProfile = {
    id: 'p1',
    userId: 'u1',
    stageName: 'The Amazing Alice',
    bio: 'A versatile performer with a passion for engaging audiences across a wide variety of shows and events. Skilled, reliable, and professional at all times.',
    specialties: ['Juggling', 'Magic', 'Acrobatics'],
    experienceLevel: 'expert',
    hourlyRate: 150,
    currency: 'USD',
    availabilityStatus: 'available',
    profileImageUrl: 'https://example.com/alice.jpg',
    contactPhone: '555-0001',
    contactEmail: 'alice@example.com',
    location: { city: 'Seattle', state: 'WA', country: 'USA' },
    socialLinks: { instagram: '@alice', twitter: '@alice', tiktok: '@alice', website: 'https://aliceperformer.com' },
    createdAt: new Date('2023-01-02T00:00:00Z'),
    updatedAt: new Date('2023-01-03T00:00:00Z'),
    averageRating: 4.25,
    totalReviews: 10,
    isVerified: true,
  };
  return { ...base, ...overrides } as PerformerProfile;
};

describe('PerformerProfileCard', () => {
  it('renders full non-compact profile with badges, location, bio, price, rating, social links, image, footer, and actions', async () => {
    const performer = makePerformer();
    const onContact = jest.fn();
    const onEdit = jest.fn();

    render(
      <PerformerProfileCard
        performer={performer}
        onContact={onContact}
        onEdit={onEdit}
        showActions
        compact={false}
      />
    );

    // Title and availability
    expect(screen.getByText('The Amazing Alice')).toBeInTheDocument();
    expect(screen.getByText('AVAILABLE')).toBeInTheDocument();

    // Experience badge and location
    expect(screen.getByText('EXPERT')).toBeInTheDocument();
    expect(screen.getByText(/Seattle, WA/)).toBeInTheDocument();

    // Specialties badges
    expect(screen.getByText('Juggling')).toBeInTheDocument();
    expect(screen.getByText('Magic')).toBeInTheDocument();
    expect(screen.getByText('Acrobatics')).toBeInTheDocument();

    // Bio should be truncated (length > 100)
    const bio = screen.getByText(/A versatile performer/);
    expect(bio.textContent).toMatch(/\.\.\.$/);

    // Hourly rate with USD displays hr
    expect(screen.getByText('$150/hr')).toBeInTheDocument();

    // Rating shown to 1 decimal and with total reviews
    expect(screen.getByText('⭐ 4.3')).toBeInTheDocument();
    expect(screen.getByText('(10)')).toBeInTheDocument();

    // Social links are present with proper hrefs
    expect(screen.getByRole('link', { name: '📸' })).toHaveAttribute('href', 'https://instagram.com/alice');
    expect(screen.getByRole('link', { name: '🐦' })).toHaveAttribute('href', 'https://twitter.com/alice');
    expect(screen.getByRole('link', { name: '🎵' })).toHaveAttribute('href', 'https://tiktok.com/@alice');
    expect(screen.getByRole('link', { name: '🌐' })).toHaveAttribute('href', 'https://aliceperformer.com');

    // Image present with style height for non-compact
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', 'https://example.com/alice.jpg');
    expect(img).toHaveStyle('height: 200px');

    // Footer with member since date and Verified
    const expectedDate = performer.createdAt.toLocaleDateString();
    expect(screen.getByText(new RegExp(`Member since ${expectedDate}`))).toBeInTheDocument();
    expect(screen.getByText('✓ Verified')).toBeInTheDocument();

    // Actions and click handlers
    const contactBtn = screen.getByRole('button', { name: 'Contact' });
    const editBtn = screen.getByRole('button', { name: 'Edit Profile' });
    const user = userEvent.setup();
    await user.click(contactBtn);
    await user.click(editBtn);
    expect(onContact).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('hides bio, social links, and footer in compact mode and adjusts image height', () => {
    const performer = makePerformer();
    render(<PerformerProfileCard performer={performer} compact showActions={false} />);

    // Bio not shown when compact
    expect(screen.queryByText(/A versatile performer/)).not.toBeInTheDocument();

    // Social links not rendered in compact
    expect(screen.queryByRole('link', { name: '📸' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🐦' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🎵' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🌐' })).not.toBeInTheDocument();

    // Footer not present in compact
    expect(screen.queryByText(/Member since/)).not.toBeInTheDocument();
    expect(screen.queryByText('✓ Verified')).not.toBeInTheDocument();

    // Image height is 150px in compact mode
    const img = screen.getByRole('img');
    expect(img).toHaveStyle('height: 150px');
  });

  it('renders sensible defaults and hides optional sections when data is missing', () => {
    const performer = makePerformer({
      stageName: undefined,
      specialties: [],
      bio: undefined,
      hourlyRate: undefined,
      averageRating: undefined,
      totalReviews: undefined,
      profileImageUrl: undefined,
      location: {},
      socialLinks: {},
      isVerified: false,
    });

    render(
      <PerformerProfileCard
        performer={performer}
        showActions={false}
        compact={false}
      />
    );

    // Title defaults
    expect(screen.getByText('Unnamed Performer')).toBeInTheDocument();

    // No specialties badges
    expect(screen.queryByText('Juggling')).not.toBeInTheDocument();

    // No location
    expect(screen.queryByText(/📍/)).not.toBeInTheDocument();

    // No bio
    expect(screen.queryByText(/A versatile performer/)).not.toBeInTheDocument();

    // No hourly rate
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();

    // No rating or reviews
    expect(screen.queryByText(/⭐/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\(\d+\)/)).not.toBeInTheDocument();

    // No social links
    expect(screen.queryByRole('link', { name: '📸' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🐦' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🎵' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '🌐' })).not.toBeInTheDocument();

    // No image
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    // Footer still present (non-compact) but not verified
    const expectedDate = performer.createdAt.toLocaleDateString();
    expect(screen.getByText(new RegExp(`Member since ${expectedDate}`))).toBeInTheDocument();
    expect(screen.queryByText('✓ Verified')).not.toBeInTheDocument();
  });

  it('shows non-USD currency code instead of hr', () => {
    const performer = makePerformer({ hourlyRate: 200, currency: 'EUR' });
    render(<PerformerProfileCard performer={performer} />);
    expect(screen.getByText('$200/EUR')).toBeInTheDocument();
  });

  it('respects showActions=false and hides action buttons even if handlers provided', () => {
    const performer = makePerformer();
    render(
      <PerformerProfileCard
        performer={performer}
        onContact={jest.fn()}
        onEdit={jest.fn()}
        showActions={false}
      />
    );

    expect(screen.queryByRole('button', { name: 'Contact' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Profile' })).not.toBeInTheDocument();
  });

  it.each([
    ['available', 'AVAILABLE'] as const,
    ['busy', 'BUSY'] as const,
    ['unavailable', 'UNAVAILABLE'] as const,
  ])('shows availability status %s as badge text %s', (status, expected) => {
    const performer = makePerformer({ availabilityStatus: status as any });
    render(<PerformerProfileCard performer={performer} />);
    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
