# Data Model: Fine-Grained Authorization & User Management

**Feature**: Fine-Grained Authorization & User Management  
**Phase**: 1 (Design)  
**Date**: 2025-10-10

## Database Schema

### User Role System

```sql
-- User role assignments table
CREATE TABLE user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'moderator', 'producer', 'performer')),
    assigned_by UUID REFERENCES auth.users(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    
    -- Constraints
    UNIQUE(user_id, role, is_active),
    CHECK (assigned_by != user_id OR role = 'producer') -- Prevent self-assignment except default producer
);

-- Role change audit trail
CREATE TABLE role_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id),
    old_role VARCHAR(20),
    new_role VARCHAR(20) NOT NULL,
    changed_by UUID NOT NULL REFERENCES auth.users(id),
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    reason TEXT,
    ip_address INET
);

-- Row Level Security Policies
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own role
CREATE POLICY "Users can view own role" ON user_roles
    FOR SELECT USING (user_id = auth.uid());

-- Policy: Admins can manage all roles
CREATE POLICY "Admins can manage roles" ON user_roles
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_roles ur 
            WHERE ur.user_id = auth.uid() 
            AND ur.role = 'admin' 
            AND ur.is_active = true
        )
    );

-- Policy: Moderators can view producer/performer roles
CREATE POLICY "Moderators can view some roles" ON user_roles
    FOR SELECT USING (
        role IN ('producer', 'performer') AND
        EXISTS (
            SELECT 1 FROM user_roles ur 
            WHERE ur.user_id = auth.uid() 
            AND ur.role IN ('admin', 'moderator') 
            AND ur.is_active = true
        )
    );
```

### Performer Profiles

```sql
-- Extended performer profile information
CREATE TABLE performer_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    stage_name VARCHAR(100),
    bio TEXT,
    specialties TEXT[], -- Array of performance specialties
    experience_level VARCHAR(20) CHECK (experience_level IN ('beginner', 'intermediate', 'professional', 'expert')),
    hourly_rate DECIMAL(10,2),
    currency VARCHAR(3) DEFAULT 'USD',
    availability_status VARCHAR(20) DEFAULT 'available' CHECK (availability_status IN ('available', 'busy', 'unavailable')),
    profile_image_url TEXT,
    contact_phone VARCHAR(20),
    contact_email VARCHAR(255),
    location_city VARCHAR(100),
    location_state VARCHAR(100),
    location_country VARCHAR(100),
    social_links JSONB DEFAULT '{}', -- {instagram: "@handle", twitter: "@handle", etc}
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(user_id),
    CHECK (hourly_rate >= 0)
);

-- Performer ratings and reviews
CREATE TABLE performer_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    performer_id UUID NOT NULL REFERENCES performer_profiles(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES auth.users(id),
    show_id UUID REFERENCES shows(id),
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(performer_id, reviewer_id, show_id)
);

-- RLS Policies for performer profiles
ALTER TABLE performer_profiles ENABLE ROW LEVEL SECURITY;

-- Policy: Users can manage their own profile
CREATE POLICY "Users manage own profile" ON performer_profiles
    FOR ALL USING (user_id = auth.uid());

-- Policy: Authenticated users can view active performer profiles
CREATE POLICY "View performer profiles" ON performer_profiles
    FOR SELECT USING (auth.role() = 'authenticated');
```

### Calendar and Scheduling

```sql
-- Calendar events with role-based permissions
CREATE TABLE calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    show_id UUID REFERENCES shows(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    event_type VARCHAR(50) DEFAULT 'rehearsal' CHECK (event_type IN ('rehearsal', 'performance', 'meeting', 'audition', 'other')),
    location VARCHAR(255),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    is_public BOOLEAN DEFAULT false,
    recurring_pattern JSONB, -- {frequency: 'weekly', interval: 1, days: ['monday', 'wednesday']}
    attendee_ids UUID[] DEFAULT '{}',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CHECK (end_time > start_time)
);

-- Performer availability tracking
CREATE TABLE performer_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    performer_id UUID NOT NULL REFERENCES performer_profiles(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    availability_type VARCHAR(20) DEFAULT 'available' CHECK (availability_type IN ('available', 'busy', 'maybe')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CHECK (end_time > start_time)
);

-- RLS Policies for calendar
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view events for their shows or public events
CREATE POLICY "View calendar events" ON calendar_events
    FOR SELECT USING (
        is_public = true OR
        created_by = auth.uid() OR
        show_id IN (
            SELECT id FROM shows WHERE created_by = auth.uid()
        ) OR
        auth.uid() = ANY(attendee_ids)
    );
```

### Contact Management and Import

```sql
-- Contact storage with import tracking
CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    company VARCHAR(255),
    role VARCHAR(100), -- Industry role (agent, director, etc)
    tags TEXT[] DEFAULT '{}',
    notes TEXT,
    contact_source VARCHAR(50) DEFAULT 'manual' CHECK (contact_source IN ('manual', 'import', 'sync', 'referral')),
    import_batch_id UUID REFERENCES contact_import_jobs(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(user_id, email) -- Prevent duplicate contacts per user
);

-- Contact import job tracking
CREATE TABLE contact_import_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    file_size INTEGER,
    import_format VARCHAR(20) CHECK (import_format IN ('csv', 'vcard', 'json')),
    status VARCHAR(20) DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed', 'cancelled')),
    total_contacts INTEGER DEFAULT 0,
    imported_contacts INTEGER DEFAULT 0,
    failed_contacts INTEGER DEFAULT 0,
    duplicate_contacts INTEGER DEFAULT 0,
    error_details JSONB DEFAULT '{}',
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    
    -- Indexes for efficient querying
    INDEX idx_contact_imports_user_id ON contact_import_jobs(user_id),
    INDEX idx_contact_imports_status ON contact_import_jobs(status)
);

-- RLS Policies for contacts
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own contacts" ON contacts
    FOR ALL USING (user_id = auth.uid());
```

### Booking and Notification System

```sql
-- Booking notifications queue
CREATE TABLE booking_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES auth.users(id),
    sender_id UUID REFERENCES auth.users(id),
    show_id UUID REFERENCES shows(id),
    notification_type VARCHAR(50) NOT NULL CHECK (notification_type IN ('booking_request', 'booking_confirmation', 'booking_cancellation', 'schedule_change', 'general')),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    action_url TEXT, -- Deep link to relevant page
    is_read BOOLEAN DEFAULT false,
    is_sent BOOLEAN DEFAULT false,
    sent_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}', -- Additional context data
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Indexes for efficient notification queries
    INDEX idx_notifications_recipient ON booking_notifications(recipient_id, is_read),
    INDEX idx_notifications_type ON booking_notifications(notification_type),
    INDEX idx_notifications_expires ON booking_notifications(expires_at)
);

-- Notification preferences per user
CREATE TABLE notification_preferences (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email_notifications BOOLEAN DEFAULT true,
    push_notifications BOOLEAN DEFAULT true,
    sms_notifications BOOLEAN DEFAULT false,
    notification_types JSONB DEFAULT '{"booking_request": true, "booking_confirmation": true, "booking_cancellation": true, "schedule_change": true}',
    quiet_hours_start TIME DEFAULT '22:00',
    quiet_hours_end TIME DEFAULT '08:00',
    timezone VARCHAR(50) DEFAULT 'UTC',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS Policies for notifications
ALTER TABLE booking_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own notifications" ON booking_notifications
    FOR ALL USING (recipient_id = auth.uid());
```

## Entity Relationships

### Core Entities

1. **User** (auth.users)
   - Has one active role (user_roles)
   - May have one performer profile
   - Owns multiple contacts
   - Receives multiple notifications

2. **Role** (user_roles)
   - Belongs to one user
   - Tracked in audit log
   - Determines access permissions

3. **Performer Profile** (performer_profiles)
   - Belongs to one user
   - Has multiple reviews
   - Has availability periods

4. **Show** (existing shows table)
   - Has multiple calendar events
   - Referenced in notifications
   - Has performer assignments

5. **Contact** (contacts)
   - Belongs to one user
   - May be part of import batch
   - Tagged and categorized

6. **Notification** (booking_notifications)
   - Belongs to one recipient
   - May reference show/sender
   - Has read/sent status

### Permission Matrix

| Role | User Mgmt | Show Mgmt | Calendar | Contacts | Performer Profiles |
|------|-----------|-----------|----------|----------|--------------------|
| Admin | Full | All Shows | All Events | Own | All Profiles |
| Moderator | View Only | All Shows | Show Events | Own | Edit All |
| Producer | None | Own Shows | Own Events | Own | View/Invite |
| Performer | None | Assigned Only | Own Availability | Own | Edit Own |

## Data Migration Strategy

### New Installation
- Default admin role created during setup
- New users automatically assigned "producer" role
- Sample performer profiles for demonstration

### Existing Installation
1. Add role system tables
2. Assign existing users "producer" role by default
3. Promote first user to admin
4. Migrate existing show ownership to role-based permissions

## Performance Considerations

### Indexing Strategy
```sql
-- Critical indexes for performance
CREATE INDEX idx_user_roles_active ON user_roles(user_id, role) WHERE is_active = true;
CREATE INDEX idx_performer_profiles_location ON performer_profiles(location_city, location_state);
CREATE INDEX idx_calendar_events_time ON calendar_events(start_time, end_time);
CREATE INDEX idx_contacts_search ON contacts USING gin(to_tsvector('english', name || ' ' || coalesce(email, '') || ' ' || coalesce(company, '')));
```

### Caching Strategy
- Role permissions cached in application layer (5 minute TTL)
- Performer profiles cached with invalidation on update
- Calendar events cached per show/user combination
- Notification counts cached and updated via real-time subscriptions

### Query Optimization
- Use RLS policies to automatically filter data
- Paginate large result sets (contacts, notifications)
- Batch notification operations
- Optimize calendar queries with time-based indexes