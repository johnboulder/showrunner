import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { orgService } from '../services/org-service';
import { useAuth } from './supabase-auth-context';
import type { Organization } from '~/types/org-types';

const STORAGE_KEY = 'showrunner_active_org';

interface OrgContextType {
  activeOrg: Organization | null;
  organizations: Organization[];
  isLoading: boolean;
  setActiveOrg: (orgId: string) => void;
  refreshOrganizations: () => Promise<void>;
}

const OrgContext = createContext<OrgContextType | undefined>(undefined);

export const OrgProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [activeOrg, setActiveOrgState] = useState<Organization | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadOrganizations = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setOrganizations([]);
      setActiveOrgState(null);
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await orgService.getUserOrganizations();
      if (error || !data) {
        console.error('Error loading organizations:', error);
        setOrganizations([]);
        setActiveOrgState(null);
        return;
      }

      setOrganizations(data);

      // Restore from localStorage or auto-select first
      const savedOrgId = localStorage.getItem(STORAGE_KEY);
      const savedOrg = savedOrgId ? data.find(o => o.id === savedOrgId) : null;
      const selected = savedOrg ?? data[0] ?? null;
      setActiveOrgState(selected);

      if (selected) {
        localStorage.setItem(STORAGE_KEY, selected.id);
      }
    } catch (err) {
      console.error('Error loading organizations:', err);
      setOrganizations([]);
      setActiveOrgState(null);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    loadOrganizations();
  }, [loadOrganizations]);

  const setActiveOrg = useCallback((orgId: string) => {
    const org = organizations.find(o => o.id === orgId);
    if (!org) return; // Ignore unknown org IDs
    setActiveOrgState(org);
    localStorage.setItem(STORAGE_KEY, orgId);
  }, [organizations]);

  const value: OrgContextType = {
    activeOrg,
    organizations,
    isLoading,
    setActiveOrg,
    refreshOrganizations: loadOrganizations,
  };

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
};

export const useOrg = (): OrgContextType => {
  const context = useContext(OrgContext);
  if (!context) {
    throw new Error('useOrg must be used within an OrgProvider');
  }
  return context;
};
