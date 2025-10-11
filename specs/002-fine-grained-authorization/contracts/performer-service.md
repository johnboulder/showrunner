# API Contracts: Performer Service

**Feature**: Fine-Grained Authorization & User Management  
**Service**: Performer Profile Management  
**Date**: 2025-10-10

## Interface Definition

### Service: PerformerService

```typescript
export interface PerformerService {
  // Profile management
  getPerformerProfile(userId: string): Promise<PerformerProfile>;
  updatePerformerProfile(userId: string, updates: Partial<PerformerProfileUpdate>): Promise<PerformerProfile>;
  createPerformerProfile(userId: string, profile: CreatePerformerProfile): Promise<PerformerProfile>;
  deletePerformerProfile(userId: string): Promise<void>;
  
  // Directory and search
  searchPerformers(criteria: PerformerSearchCriteria, requesterId: string): Promise<PerformerSearchResult>;
  getPerformersByLocation(city: string, state: string, requesterId: string): Promise<PerformerProfile[]>;
  getFeaturedPerformers(requesterId: string): Promise<PerformerProfile[]>;
  
  // Availability management
  updateAvailability(performerId: string, availability: AvailabilityUpdate[]): Promise<void>;
  getAvailability(performerId: string, startDate: Date, endDate: Date): Promise<AvailabilityPeriod[]>;
  
  // Reviews and ratings
  addReview(performerId: string, reviewerId: string, review: CreatePerformerReview): Promise<PerformerReview>;
  getReviews(performerId: string, requesterId: string): Promise<PerformerReview[]>;
  getAverageRating(performerId: string): Promise<number>;
}
```

## Type Definitions

```typescript
export interface PerformerProfile {
  id: string;
  userId: string;
  stageName?: string;
  bio?: string;
  specialties: string[];
  experienceLevel: 'beginner' | 'intermediate' | 'professional' | 'expert';
  hourlyRate?: number;
  currency: string;
  availabilityStatus: 'available' | 'busy' | 'unavailable';
  profileImageUrl?: string;
  contactPhone?: string;
  contactEmail?: string;
  location: {
    city?: string;
    state?: string;
    country?: string;
  };
  socialLinks: {
    instagram?: string;
    twitter?: string;
    tiktok?: string;
    website?: string;
  };
  createdAt: Date;
  updatedAt: Date;
  
  // Computed fields
  averageRating?: number;
  totalReviews?: number;
  isVerified?: boolean;
}

export interface CreatePerformerProfile {
  stageName?: string;
  bio?: string;
  specialties: string[];
  experienceLevel: 'beginner' | 'intermediate' | 'professional' | 'expert';
  hourlyRate?: number;
  currency?: string;
  contactPhone?: string;
  contactEmail?: string;
  location?: {
    city?: string;
    state?: string;
    country?: string;
  };
  socialLinks?: {
    instagram?: string;
    twitter?: string;
    tiktok?: string;
    website?: string;
  };
}

export interface PerformerProfileUpdate extends Partial<CreatePerformerProfile> {
  availabilityStatus?: 'available' | 'busy' | 'unavailable';
  profileImageUrl?: string;
}

export interface PerformerSearchCriteria {
  query?: string; // Name, bio, or specialty search
  specialties?: string[];
  experienceLevel?: ('beginner' | 'intermediate' | 'professional' | 'expert')[];
  location?: {
    city?: string;
    state?: string;
    country?: string;
    radius?: number; // miles
  };
  availability?: {
    startDate?: Date;
    endDate?: Date;
    status?: ('available' | 'busy' | 'unavailable')[];
  };
  hourlyRate?: {
    min?: number;
    max?: number;
    currency?: string;
  };
  rating?: {
    min?: number;
  };
  page?: number;
  limit?: number;
  sortBy?: 'rating' | 'price_low' | 'price_high' | 'distance' | 'reviews' | 'created';
}

export interface PerformerSearchResult {
  performers: PerformerProfile[];
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
  };
  filters: {
    appliedFilters: PerformerSearchCriteria;
    availableSpecialties: string[];
    priceRange: { min: number; max: number; currency: string };
  };
}

export interface AvailabilityPeriod {
  id: string;
  performerId: string;
  startTime: Date;
  endTime: Date;
  availabilityType: 'available' | 'busy' | 'maybe';
  notes?: string;
  createdAt: Date;
}

export interface AvailabilityUpdate {
  startTime: Date;
  endTime: Date;
  availabilityType: 'available' | 'busy' | 'maybe';
  notes?: string;
}

export interface CreatePerformerReview {
  showId?: string;
  rating: number; // 1-5
  reviewText?: string;
}

export interface PerformerReview {
  id: string;
  performerId: string;
  reviewerId: string;
  reviewerName: string;
  showId?: string;
  showTitle?: string;
  rating: number;
  reviewText?: string;
  createdAt: Date;
}
```

## API Endpoints

### GET /api/performers/profile/:userId
Get performer profile

**Authorization**: Public (limited info), Authenticated (full info), Owner (private info)  
**Response**:
```json
{
  "id": "uuid",
  "userId": "uuid",
  "stageName": "John the Great",
  "bio": "Professional magician with 10+ years experience",
  "specialties": ["magic", "comedy", "children's entertainment"],
  "experienceLevel": "professional",
  "hourlyRate": 150.00,
  "currency": "USD",
  "availabilityStatus": "available",
  "profileImageUrl": "https://example.com/images/profile.jpg",
  "location": {
    "city": "Los Angeles",
    "state": "CA",
    "country": "USA"
  },
  "socialLinks": {
    "instagram": "@johnthegreat",
    "website": "https://johnthegreat.com"
  },
  "averageRating": 4.8,
  "totalReviews": 23,
  "isVerified": true,
  "createdAt": "2025-09-01T10:00:00Z",
  "updatedAt": "2025-10-09T15:30:00Z"
}
```

**Notes**:
- Contact information only visible to owner and users they've worked with
- Hourly rate hidden for unauthenticated users

### PUT /api/performers/profile
Update performer profile

**Authorization**: Owner only  
**Request**:
```json
{
  "stageName": "Johnny the Magnificent",
  "bio": "Updated bio with recent achievements",
  "specialties": ["magic", "comedy", "mentalism"],
  "hourlyRate": 175.00,
  "availabilityStatus": "busy",
  "location": {
    "city": "San Francisco",
    "state": "CA"
  }
}
```

**Response**: Updated profile object

### POST /api/performers/search
Search performer directory

**Authorization**: Authenticated users (producers, moderators, admins)  
**Request**:
```json
{
  "query": "magic comedy",
  "specialties": ["magic", "comedy"],
  "location": {
    "city": "Los Angeles",
    "state": "CA",
    "radius": 50
  },
  "availability": {
    "startDate": "2025-10-15T00:00:00Z",
    "endDate": "2025-10-20T00:00:00Z",
    "status": ["available", "maybe"]
  },
  "hourlyRate": {
    "min": 100,
    "max": 300,
    "currency": "USD"
  },
  "rating": {
    "min": 4.0
  },
  "page": 1,
  "limit": 20,
  "sortBy": "rating"
}
```

**Response**:
```json
{
  "performers": [
    {
      "id": "uuid",
      "stageName": "Magic Mike",
      "specialties": ["magic", "comedy"],
      "experienceLevel": "professional",
      "location": { "city": "Los Angeles", "state": "CA" },
      "averageRating": 4.9,
      "totalReviews": 45,
      "availabilityStatus": "available"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "totalCount": 15,
    "totalPages": 1
  },
  "filters": {
    "appliedFilters": { /* echoed search criteria */ },
    "availableSpecialties": ["magic", "comedy", "music", "dance"],
    "priceRange": { "min": 50, "max": 500, "currency": "USD" }
  }
}
```

### GET /api/performers/availability/:performerId
Get performer availability

**Authorization**: Owner, or users with show connection  
**Query Parameters**:
- `startDate`: ISO date string
- `endDate`: ISO date string

**Response**:
```json
{
  "availability": [
    {
      "id": "uuid",
      "startTime": "2025-10-15T09:00:00Z",
      "endTime": "2025-10-15T17:00:00Z",
      "availabilityType": "available",
      "notes": "Flexible on timing"
    },
    {
      "id": "uuid", 
      "startTime": "2025-10-16T19:00:00Z",
      "endTime": "2025-10-16T23:00:00Z",
      "availabilityType": "busy",
      "notes": "Booked show"
    }
  ]
}
```

### PUT /api/performers/availability/:performerId
Update availability periods

**Authorization**: Owner only  
**Request**:
```json
{
  "availability": [
    {
      "startTime": "2025-10-20T10:00:00Z",
      "endTime": "2025-10-20T18:00:00Z",
      "availabilityType": "available",
      "notes": "Available for bookings"
    }
  ]
}
```

### POST /api/performers/reviews
Add performer review

**Authorization**: Users who have worked with performer (show connection required)  
**Request**:
```json
{
  "performerId": "uuid",
  "showId": "uuid",
  "rating": 5,
  "reviewText": "Excellent performance, very professional and entertaining!"
}
```

**Response**:
```json
{
  "id": "uuid",
  "performerId": "uuid",
  "reviewerId": "uuid",
  "reviewerName": "Jane Producer",
  "showId": "uuid",
  "showTitle": "Corporate Holiday Party",
  "rating": 5,
  "reviewText": "Excellent performance, very professional and entertaining!",
  "createdAt": "2025-10-10T16:00:00Z"
}
```

### GET /api/performers/reviews/:performerId
Get performer reviews

**Authorization**: Public (with pagination and filtering)  
**Query Parameters**:
- `page`: Page number (default: 1)
- `limit`: Reviews per page (default: 10, max: 50)
- `minRating`: Filter by minimum rating

**Response**:
```json
{
  "reviews": [
    {
      "id": "uuid",
      "reviewerName": "Jane Producer",
      "showTitle": "Corporate Holiday Party", 
      "rating": 5,
      "reviewText": "Excellent performance!",
      "createdAt": "2025-10-10T16:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalCount": 23,
    "totalPages": 3
  },
  "summary": {
    "averageRating": 4.8,
    "totalReviews": 23,
    "ratingDistribution": {
      "5": 18,
      "4": 4,
      "3": 1,
      "2": 0,
      "1": 0
    }
  }
}
```

## Error Handling

### Standard Error Codes
- `PROFILE_NOT_FOUND`: Performer profile doesn't exist
- `UNAUTHORIZED_ACCESS`: User cannot view/edit this profile
- `INVALID_SPECIALTIES`: Unknown specialty provided
- `INVALID_AVAILABILITY`: Invalid date range or overlap
- `REVIEW_EXISTS`: User already reviewed this performer for this show
- `SHOW_CONNECTION_REQUIRED`: Must have worked together to leave review

### Validation Rules
- Hourly rate must be positive number
- Availability periods cannot overlap for same performer
- Reviews require rating between 1-5
- Only one review per user per show per performer
- Profile images must be valid image URLs
- Social media links must be valid URLs