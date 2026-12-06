import { supabase } from '../config/supabase';

// Performer Profile Types
export interface PerformerProfile {
  id: string;
  userId: string | null;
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
  stageName: string;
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

export interface PerformerSearchCriteria {
  query?: string;
  specialties?: string[];
  experienceLevel?: ('beginner' | 'intermediate' | 'professional' | 'expert')[];
  location?: {
    city?: string;
    state?: string;
    country?: string;
    radius?: number;
  };
  hourlyRate?: {
    min?: number;
    max?: number;
    currency?: string;
  };
  rating?: {
    min?: number;
  };
  availability?: {
    startDate?: Date;
    endDate?: Date;
    status?: ('available' | 'busy' | 'maybe')[];
  };
  page?: number;
  limit?: number;
  sortBy?: 'rating' | 'hourlyRate' | 'experience' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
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

class PerformerService {
  private supabaseClient: any;

  constructor(supabaseClient: any = supabase) {
    this.supabaseClient = supabaseClient;
  }

  // Get performer profile by user ID
  async getPerformerProfile(userId: string): Promise<{ data: PerformerProfile | null; error: any }> {
    try {
      const { data, error } = await this.supabaseClient
        .from('performer_profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        return { data: null, error };
      }

      if (!data) {
        return { data: null, error: null };
      }

      // Transform database format to interface format
      const profile: PerformerProfile = {
        id: data.id,
        userId: data.user_id,
        stageName: data.stage_name,
        bio: data.bio,
        specialties: data.specialties || [],
        experienceLevel: data.experience_level,
        hourlyRate: data.hourly_rate ? parseFloat(data.hourly_rate) : undefined,
        currency: data.currency,
        availabilityStatus: data.availability_status,
        profileImageUrl: data.profile_image_url,
        contactPhone: data.contact_phone,
        contactEmail: data.contact_email,
        location: {
          city: data.location_city,
          state: data.location_state,
          country: data.location_country,
        },
        socialLinks: data.social_links || {},
        createdAt: new Date(data.created_at),
        updatedAt: new Date(data.updated_at),
      };

      return { data: profile, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Create performer profile
  async createPerformerProfile(userId: string | null, profile: CreatePerformerProfile): Promise<{ data: PerformerProfile | null; error: any }> {
    try {
      const profileData = {
        user_id: userId,
        stage_name: profile.stageName,
        bio: profile.bio,
        specialties: profile.specialties,
        experience_level: profile.experienceLevel,
        hourly_rate: profile.hourlyRate,
        currency: profile.currency || 'USD',
        contact_phone: profile.contactPhone,
        contact_email: profile.contactEmail,
        location_city: profile.location?.city,
        location_state: profile.location?.state,
        location_country: profile.location?.country || 'USA',
        social_links: profile.socialLinks || {},
        availability_status: 'available',
      };

      const { data, error } = await this.supabaseClient
        .from('performer_profiles')
        .insert(profileData)
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      // Transform back to interface format
      const createdProfile: PerformerProfile = {
        id: data.id,
        userId: data.user_id,
        stageName: data.stage_name,
        bio: data.bio,
        specialties: data.specialties || [],
        experienceLevel: data.experience_level,
        hourlyRate: data.hourly_rate ? parseFloat(data.hourly_rate) : undefined,
        currency: data.currency,
        availabilityStatus: data.availability_status,
        profileImageUrl: data.profile_image_url,
        contactPhone: data.contact_phone,
        contactEmail: data.contact_email,
        location: {
          city: data.location_city,
          state: data.location_state,
          country: data.location_country,
        },
        socialLinks: data.social_links || {},
        createdAt: new Date(data.created_at),
        updatedAt: new Date(data.updated_at),
      };

      return { data: createdProfile, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  private mapRowToPerformerProfile(data: any): PerformerProfile {
    return {
      id: data.id,
      userId: data.user_id,
      stageName: data.stage_name,
      bio: data.bio,
      specialties: data.specialties || [],
      experienceLevel: data.experience_level,
      hourlyRate: data.hourly_rate ? parseFloat(data.hourly_rate) : undefined,
      currency: data.currency,
      availabilityStatus: data.availability_status,
      profileImageUrl: data.profile_image_url,
      contactPhone: data.contact_phone,
      contactEmail: data.contact_email,
      location: {
        city: data.location_city,
        state: data.location_state,
        country: data.location_country,
      },
      socialLinks: data.social_links || {},
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at),
    };
  }

  private buildPerformerUpdateData(
    updates: Partial<CreatePerformerProfile> & {
      availabilityStatus?: 'available' | 'busy' | 'unavailable';
      profileImageUrl?: string;
    }
  ): Record<string, any> {
    const updateData: Record<string, any> = {};

    if (updates.stageName !== undefined) updateData.stage_name = updates.stageName;
    if (updates.bio !== undefined) updateData.bio = updates.bio;
    if (updates.specialties !== undefined) updateData.specialties = updates.specialties;
    if (updates.experienceLevel !== undefined) updateData.experience_level = updates.experienceLevel;
    if (updates.hourlyRate !== undefined) updateData.hourly_rate = updates.hourlyRate;
    if (updates.currency !== undefined) updateData.currency = updates.currency;
    if (updates.contactPhone !== undefined) updateData.contact_phone = updates.contactPhone;
    if (updates.contactEmail !== undefined) updateData.contact_email = updates.contactEmail;
    if (updates.availabilityStatus !== undefined) updateData.availability_status = updates.availabilityStatus;
    if (updates.profileImageUrl !== undefined) updateData.profile_image_url = updates.profileImageUrl;

    if (updates.location) {
      if (updates.location.city !== undefined) updateData.location_city = updates.location.city;
      if (updates.location.state !== undefined) updateData.location_state = updates.location.state;
      if (updates.location.country !== undefined) updateData.location_country = updates.location.country;
    }

    if (updates.socialLinks) {
      updateData.social_links = updates.socialLinks;
    }

    updateData.updated_at = new Date().toISOString();
    return updateData;
  }

  // Update performer profile
  async updatePerformerProfile(userId: string, updates: Partial<CreatePerformerProfile> & { availabilityStatus?: 'available' | 'busy' | 'unavailable'; profileImageUrl?: string }): Promise<{ data: PerformerProfile | null; error: any }> {
    try {
      const updateData = this.buildPerformerUpdateData(updates);

      const { data, error } = await this.supabaseClient
        .from('performer_profiles')
        .update(updateData)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: this.mapRowToPerformerProfile(data), error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  async updatePerformerById(
    id: string,
    updates: Partial<CreatePerformerProfile> & {
      availabilityStatus?: 'available' | 'busy' | 'unavailable';
      profileImageUrl?: string;
    }
  ): Promise<{ data: PerformerProfile | null; error: any }> {
    try {
      const updateData = this.buildPerformerUpdateData(updates);
      const { data, error } = await this.supabaseClient
        .from('performer_profiles')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: this.mapRowToPerformerProfile(data), error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  async deletePerformerById(id: string): Promise<{ error: any }> {
    try {
      const { error } = await this.supabaseClient
        .from('performer_profiles')
        .delete()
        .eq('id', id);
      return { error: error ?? null };
    } catch (err) {
      return { error: err };
    }
  }

  // Search performers (simplified version for now)
  async searchPerformers(criteria: PerformerSearchCriteria = {}): Promise<{ data: PerformerSearchResult | null; error: any }> {
    try {
      let query = this.supabaseClient
        .from('performer_profiles')
        .select('*');

      // Apply filters
      if (criteria.specialties && criteria.specialties.length > 0) {
        query = query.overlaps('specialties', criteria.specialties);
      }

      if (criteria.experienceLevel && criteria.experienceLevel.length > 0) {
        query = query.in('experience_level', criteria.experienceLevel);
      }

      if (criteria.location?.city) {
        query = query.eq('location_city', criteria.location.city);
      }

      if (criteria.location?.state) {
        query = query.eq('location_state', criteria.location.state);
      }

      if (criteria.hourlyRate) {
        if (criteria.hourlyRate.min) {
          query = query.gte('hourly_rate', criteria.hourlyRate.min);
        }
        if (criteria.hourlyRate.max) {
          query = query.lte('hourly_rate', criteria.hourlyRate.max);
        }
      }

      // Apply pagination
      const page = criteria.page || 1;
      const limit = criteria.limit || 20;
      const offset = (page - 1) * limit;

      query = query.range(offset, offset + limit - 1);

      // Apply sorting
      const sortBy = criteria.sortBy || 'created_at';
      const sortOrder = criteria.sortOrder === 'asc' ? { ascending: true } : { ascending: false };
      
      query = query.order(sortBy === 'rating' ? 'created_at' : sortBy, sortOrder);

      const { data, error, count } = await query;

      if (error) {
        return { data: null, error };
      }

      // Transform data
      const performers: PerformerProfile[] = (data || []).map((item: any) => ({
        id: item.id,
        userId: item.user_id,
        stageName: item.stage_name,
        bio: item.bio,
        specialties: item.specialties || [],
        experienceLevel: item.experience_level,
        hourlyRate: item.hourly_rate ? parseFloat(item.hourly_rate) : undefined,
        currency: item.currency,
        availabilityStatus: item.availability_status,
        profileImageUrl: item.profile_image_url,
        contactPhone: item.contact_phone,
        contactEmail: item.contact_email,
        location: {
          city: item.location_city,
          state: item.location_state,
          country: item.location_country,
        },
        socialLinks: item.social_links || {},
        createdAt: new Date(item.created_at),
        updatedAt: new Date(item.updated_at),
      }));

      const result: PerformerSearchResult = {
        performers,
        pagination: {
          page,
          limit,
          totalCount: count || 0,
          totalPages: Math.ceil((count || 0) / limit),
        },
        filters: {
          appliedFilters: criteria,
          availableSpecialties: [], // TODO: Implement
          priceRange: { min: 0, max: 1000, currency: 'USD' }, // TODO: Implement
        },
      };

      return { data: result, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Delete performer profile
  async deletePerformerProfile(userId: string): Promise<{ error: any }> {
    try {
      const { error } = await this.supabaseClient
        .from('performer_profiles')
        .delete()
        .eq('user_id', userId);

      return { error };
    } catch (err) {
      return { error: err };
    }
  }

  // Normalize performer name for consistent matching
  private normalizePerformerName(name: string): string {
    return name.trim().toLowerCase();
  }

  // TODO use short-circuit logic, too much returning "null" in this
  async findPerformerByName(name: string): Promise<{ data: PerformerProfile | null; error: any }> {
    try {
      // Normalize the search term (trim whitespace and lowercase)
      const normalizedName = this.normalizePerformerName(name);
      
      if (!normalizedName) {
        return { data: null, error: { message: 'Performer name cannot be empty' } };
      }

      const { data, error } = await this.supabaseClient
        .from('performer_profiles')
        .select('*')
        .ilike('stage_name', normalizedName)
        .limit(1);

      if (error) {
        return { data: null, error };
      }

      if (!data || data.length === 0) {
        return { data: null, error: null };
      }

      // Get the first result
      const result = data[0];

      // Transform to interface format
      const profile: PerformerProfile = {
        id: result.id,
        userId: result.user_id,
        stageName: result.stage_name,
        bio: result.bio,
        specialties: result.specialties || [],
        experienceLevel: result.experience_level,
        hourlyRate: result.hourly_rate ? parseFloat(result.hourly_rate) : undefined,
        currency: result.currency,
        availabilityStatus: result.availability_status,
        profileImageUrl: result.profile_image_url,
        contactPhone: result.contact_phone,
        contactEmail: result.contact_email,
        location: {
          city: result.location_city,
          state: result.location_state,
          country: result.location_country,
        },
        socialLinks: result.social_links || {},
        createdAt: new Date(result.created_at),
        updatedAt: new Date(result.updated_at),
      };

      return { data: profile, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  async findOrCreatePerformerByName(name: string, userId?: string | null): Promise<{ data: PerformerProfile | null; error: any }> {
    try {
      const { data: existing, error: searchError } = await this.findPerformerByName(name);

      if (searchError) {
        return { data: null, error: searchError };
      }

      if (existing) {
        return { data: existing, error: null };
      }

      let performerUserId: string | null = userId ?? null;

      if (userId === undefined) {
        const { data: authData } = await this.supabaseClient.auth.getUser();
        const authUser = authData?.user;

        if (authUser) {
          const { data: existingProfile } = await this.getPerformerProfile(authUser.id);
          if (!existingProfile) {
            // Authenticated user without a profile yet — use their real auth ID
            performerUserId = authUser.id;
          }
          // else: user already has a profile, so this is an external performer → null
        }
        // else: not authenticated → external performer → null
      }

      // Create new profile. External performers (no auth account) have user_id = null.
      const newProfile: CreatePerformerProfile = {
        stageName: name,
        bio: `Performer profile for ${name}`,
        specialties: [],
        experienceLevel: 'beginner',
        currency: 'USD',
      };

      const result = await this.createPerformerProfile(performerUserId, newProfile);

      // If we get a duplicate key error, try to find the performer again
      if (result.error && result.error.code === '23505') {
        const { data: retry } = await this.findPerformerByName(name);
        if (retry) {
          return { data: retry, error: null };
        }
      }

      return result;
    } catch (err) {
      return { data: null, error: err };
    }
  }

  async listAllPerformers(): Promise<{ data: PerformerProfile[] | null; error: any }> {
    try {
      const { data, error } = await this.supabaseClient
        .from('performer_profiles')
        .select('*')
        .order('stage_name', { ascending: true });

      if (error) {
        return { data: null, error };
      }

      const performers: PerformerProfile[] = (data || []).map((item: any) => ({
        id: item.id,
        userId: item.user_id,
        stageName: item.stage_name,
        bio: item.bio,
        specialties: item.specialties || [],
        experienceLevel: item.experience_level,
        hourlyRate: item.hourly_rate ? parseFloat(item.hourly_rate) : undefined,
        currency: item.currency,
        availabilityStatus: item.availability_status,
        profileImageUrl: item.profile_image_url,
        contactPhone: item.contact_phone,
        contactEmail: item.contact_email,
        location: {
          city: item.location_city,
          state: item.location_state,
          country: item.location_country,
        },
        socialLinks: item.social_links || {},
        createdAt: new Date(item.created_at),
        updatedAt: new Date(item.updated_at),
      }));

      return { data: performers, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

}

export { PerformerService };
export const performerService = new PerformerService();

