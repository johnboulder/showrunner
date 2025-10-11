# API Contracts: Calendar Service

**Feature**: Fine-Grained Authorization & User Management  
**Service**: Calendar and Scheduling Management  
**Date**: 2025-10-10

## Interface Definition

### Service: CalendarService

```typescript
export interface CalendarService {
  // Event management
  createCalendarEvent(event: CreateCalendarEvent, createdBy: string): Promise<CalendarEvent>;
  updateCalendarEvent(eventId: string, updates: Partial<UpdateCalendarEvent>, updatedBy: string): Promise<CalendarEvent>;
  deleteCalendarEvent(eventId: string, deletedBy: string): Promise<void>;
  getCalendarEvent(eventId: string, requesterId: string): Promise<CalendarEvent>;
  
  // Calendar views
  getCalendarEvents(criteria: CalendarEventCriteria, requesterId: string): Promise<CalendarEventResult>;
  getShowCalendar(showId: string, startDate: Date, endDate: Date, requesterId: string): Promise<CalendarEvent[]>;
  getUserCalendar(userId: string, startDate: Date, endDate: Date, requesterId: string): Promise<CalendarEvent[]>;
  
  // Scheduling and conflicts
  checkAvailability(attendeeIds: string[], startTime: Date, endTime: Date): Promise<AvailabilityCheck>;
  findBestTimeSlot(criteria: TimeSlotCriteria): Promise<TimeSlotSuggestion[]>;
  
  // Recurring events
  createRecurringEvent(event: CreateRecurringEvent, createdBy: string): Promise<CalendarEvent[]>;
  updateRecurringSeries(seriesId: string, updates: Partial<UpdateRecurringEvent>, scope: RecurringUpdateScope, updatedBy: string): Promise<CalendarEvent[]>;
}
```

## Type Definitions

```typescript
export interface CalendarEvent {
  id: string;
  showId?: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  eventType: 'rehearsal' | 'performance' | 'meeting' | 'audition' | 'other';
  location?: string;
  createdBy: string;
  isPublic: boolean;
  attendeeIds: string[];
  attendees?: EventAttendee[]; // Populated when requested
  notes?: string;
  recurringPattern?: RecurringPattern;
  recurringSeriesId?: string;
  createdAt: Date;
  updatedAt: Date;
  
  // Computed fields
  canEdit?: boolean;
  conflictsWith?: string[]; // Event IDs that conflict
  showTitle?: string; // If associated with show
}

export interface CreateCalendarEvent {
  showId?: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  eventType: 'rehearsal' | 'performance' | 'meeting' | 'audition' | 'other';
  location?: string;
  isPublic?: boolean;
  attendeeIds?: string[];
  notes?: string;
}

export interface UpdateCalendarEvent extends Partial<CreateCalendarEvent> {
  // All fields from CreateCalendarEvent can be updated
}

export interface CreateRecurringEvent extends CreateCalendarEvent {
  recurringPattern: RecurringPattern;
  recurringEnd: Date | number; // End date or number of occurrences
}

export interface UpdateRecurringEvent extends Partial<CreateRecurringEvent> {
  // Updates that can be applied to recurring series
}

export type RecurringUpdateScope = 'this_event' | 'this_and_future' | 'all_events';

export interface RecurringPattern {
  frequency: 'daily' | 'weekly' | 'monthly';
  interval: number; // Every N days/weeks/months
  daysOfWeek?: number[]; // For weekly: 0=Sunday, 1=Monday, etc.
  dayOfMonth?: number; // For monthly: 1-31
  exceptions?: Date[]; // Dates to skip
}

export interface EventAttendee {
  userId: string;
  name: string;
  email?: string;
  role: string;
  responseStatus: 'pending' | 'accepted' | 'declined' | 'tentative';
  respondedAt?: Date;
}

export interface CalendarEventCriteria {
  showId?: string;
  eventType?: ('rehearsal' | 'performance' | 'meeting' | 'audition' | 'other')[];
  attendeeId?: string;
  startDate: Date;
  endDate: Date;
  isPublic?: boolean;
  includeAttendees?: boolean;
  page?: number;
  limit?: number;
}

export interface CalendarEventResult {
  events: CalendarEvent[];
  pagination?: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface AvailabilityCheck {
  isAvailable: boolean;
  conflicts: AvailabilityConflict[];
  suggestions?: TimeSlotSuggestion[];
}

export interface AvailabilityConflict {
  attendeeId: string;
  attendeeName: string;
  conflictingEventId: string;
  conflictingEventTitle: string;
  conflictStartTime: Date;
  conflictEndTime: Date;
}

export interface TimeSlotCriteria {
  attendeeIds: string[];
  durationMinutes: number;
  preferredStartTime?: Date;
  preferredEndTime?: Date;
  dateRange: {
    startDate: Date;
    endDate: Date;
  };
  timeConstraints?: {
    earliestTime: string; // "09:00"
    latestTime: string; // "18:00"
    excludeWeekends?: boolean;
  };
  maxSuggestions?: number;
}

export interface TimeSlotSuggestion {
  startTime: Date;
  endTime: Date;
  confidence: number; // 0-1, how good this slot is
  conflictCount: number;
  reason: string;
}
```

## API Endpoints

### POST /api/calendar/events
Create calendar event

**Authorization**: Authenticated user, show member for show events  
**Request**:
```json
{
  "showId": "uuid",
  "title": "Dress Rehearsal",
  "description": "Final rehearsal before opening night",
  "startTime": "2025-10-15T19:00:00Z",
  "endTime": "2025-10-15T22:00:00Z",
  "eventType": "rehearsal",
  "location": "Main Theater",
  "isPublic": false,
  "attendeeIds": ["uuid1", "uuid2", "uuid3"],
  "notes": "Full costume and makeup required"
}
```

**Response**:
```json
{
  "id": "uuid",
  "showId": "uuid",
  "title": "Dress Rehearsal",
  "description": "Final rehearsal before opening night",
  "startTime": "2025-10-15T19:00:00Z",
  "endTime": "2025-10-15T22:00:00Z",
  "eventType": "rehearsal",
  "location": "Main Theater",
  "createdBy": "uuid",
  "isPublic": false,
  "attendeeIds": ["uuid1", "uuid2", "uuid3"],
  "notes": "Full costume and makeup required",
  "canEdit": true,
  "createdAt": "2025-10-10T16:30:00Z",
  "updatedAt": "2025-10-10T16:30:00Z"
}
```

### GET /api/calendar/events
Get calendar events

**Authorization**: Authenticated user (filtered by permissions)  
**Query Parameters**:
- `showId`: Filter by show (optional)
- `eventType`: Comma-separated event types (optional)
- `attendeeId`: Filter by attendee (optional)
- `startDate`: ISO date string (required)
- `endDate`: ISO date string (required)
- `isPublic`: Filter by public/private (optional)
- `includeAttendees`: Include attendee details (default: false)
- `page`: Page number (default: 1)
- `limit`: Events per page (default: 100, max: 500)

**Response**:
```json
{
  "events": [
    {
      "id": "uuid",
      "showId": "uuid",
      "title": "Dress Rehearsal",
      "startTime": "2025-10-15T19:00:00Z",
      "endTime": "2025-10-15T22:00:00Z",
      "eventType": "rehearsal",
      "location": "Main Theater",
      "isPublic": false,
      "attendeeIds": ["uuid1", "uuid2"],
      "showTitle": "Romeo and Juliet",
      "canEdit": true,
      "attendees": [
        {
          "userId": "uuid1",
          "name": "John Actor",
          "role": "performer",
          "responseStatus": "accepted",
          "respondedAt": "2025-10-12T10:00:00Z"
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 100,
    "totalCount": 15,
    "totalPages": 1
  }
}
```

### PUT /api/calendar/events/:eventId
Update calendar event

**Authorization**: Event creator, show manager, admin  
**Request**: Same as create, all fields optional

### DELETE /api/calendar/events/:eventId
Delete calendar event

**Authorization**: Event creator, show manager, admin  
**Response**: `204 No Content`

### POST /api/calendar/availability/check
Check attendee availability

**Authorization**: Authenticated user  
**Request**:
```json
{
  "attendeeIds": ["uuid1", "uuid2", "uuid3"],
  "startTime": "2025-10-15T19:00:00Z",
  "endTime": "2025-10-15T22:00:00Z"
}
```

**Response**:
```json
{
  "isAvailable": false,
  "conflicts": [
    {
      "attendeeId": "uuid2",
      "attendeeName": "Jane Actor",
      "conflictingEventId": "uuid",
      "conflictingEventTitle": "Other Rehearsal",
      "conflictStartTime": "2025-10-15T18:00:00Z",
      "conflictEndTime": "2025-10-15T21:00:00Z"
    }
  ],
  "suggestions": [
    {
      "startTime": "2025-10-16T19:00:00Z",
      "endTime": "2025-10-16T22:00:00Z",
      "confidence": 0.95,
      "conflictCount": 0,
      "reason": "All attendees available, preferred time slot"
    }
  ]
}
```

### POST /api/calendar/time-slots/suggest
Find optimal time slots

**Authorization**: Authenticated user  
**Request**:
```json
{
  "attendeeIds": ["uuid1", "uuid2", "uuid3"],
  "durationMinutes": 180,
  "dateRange": {
    "startDate": "2025-10-15T00:00:00Z",
    "endDate": "2025-10-22T00:00:00Z"
  },
  "timeConstraints": {
    "earliestTime": "09:00",
    "latestTime": "22:00",
    "excludeWeekends": false
  },
  "maxSuggestions": 10
}
```

**Response**:
```json
{
  "suggestions": [
    {
      "startTime": "2025-10-16T19:00:00Z",
      "endTime": "2025-10-16T22:00:00Z",
      "confidence": 0.95,
      "conflictCount": 0,
      "reason": "All attendees available, optimal time"
    },
    {
      "startTime": "2025-10-17T14:00:00Z",
      "endTime": "2025-10-17T17:00:00Z",
      "confidence": 0.80,
      "conflictCount": 0,
      "reason": "All available, afternoon slot"
    }
  ]
}
```

### POST /api/calendar/events/recurring
Create recurring event series

**Authorization**: Authenticated user, show member for show events  
**Request**:
```json
{
  "showId": "uuid",
  "title": "Weekly Rehearsal",
  "startTime": "2025-10-15T19:00:00Z",
  "endTime": "2025-10-15T21:00:00Z",
  "eventType": "rehearsal",
  "location": "Studio A",
  "attendeeIds": ["uuid1", "uuid2"],
  "recurringPattern": {
    "frequency": "weekly",
    "interval": 1,
    "daysOfWeek": [1, 3, 5]
  },
  "recurringEnd": "2025-12-15T00:00:00Z"
}
```

**Response**:
```json
{
  "events": [
    {
      "id": "uuid1",
      "recurringSeriesId": "series-uuid",
      "title": "Weekly Rehearsal",
      "startTime": "2025-10-15T19:00:00Z",
      "endTime": "2025-10-15T21:00:00Z"
    }
  ],
  "seriesInfo": {
    "seriesId": "series-uuid",
    "totalEvents": 24,
    "nextEventDate": "2025-10-17T19:00:00Z",
    "endDate": "2025-12-13T21:00:00Z"
  }
}
```

### GET /api/calendar/shows/:showId
Get show calendar

**Authorization**: Show member, moderator, admin  
**Query Parameters**: Same as general calendar events

**Response**: Same as events list, filtered to show

### GET /api/calendar/users/:userId
Get user's personal calendar

**Authorization**: Self, or manager with permission  
**Query Parameters**: Same as general calendar events

**Response**: Same as events list, filtered to user's events

## Error Handling

### Standard Error Codes
- `EVENT_NOT_FOUND`: Calendar event doesn't exist
- `UNAUTHORIZED_ACCESS`: User cannot view/edit this event
- `TIME_CONFLICT`: Event conflicts with existing schedule
- `INVALID_ATTENDEES`: One or more attendee IDs are invalid
- `INVALID_RECURRENCE`: Recurring pattern is malformed
- `SHOW_ACCESS_DENIED`: User cannot create events for this show
- `EVENT_IN_PAST`: Cannot modify events that have already occurred
- `ATTENDEE_LIMIT_EXCEEDED`: Too many attendees for event

### Validation Rules
- End time must be after start time
- Events cannot be longer than 24 hours
- Maximum 50 attendees per event
- Recurring events limited to 365 occurrences
- Past events can only be viewed, not modified (except notes)
- Show events require user to be show member
- Public events visible to all authenticated users

### Time Zone Handling
- All times stored and transmitted as UTC (ISO 8601)
- Client responsible for local time zone display
- Calendar searches use UTC boundaries
- Recurring patterns calculated in UTC