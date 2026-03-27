import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { orgService } from '../services/org-service';
import { useAuth } from './supabase-auth-context';
import type { Organization } from '~/types/org-types';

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
      const [orgsResult, prefsResult] = await Promise.all([
        orgService.getUserOrganizations(),
        orgService.getUserPreferences(),
      ]);
      if (orgsResult.error || !orgsResult.data) {
        console.error('Error loading organizations:', orgsResult.error);
        setOrganizations([]);
        setActiveOrgState(null);
        return;
      }

      const data = orgsResult.data;
      setOrganizations(data);

      // Restore from DB preference or auto-select first
      const savedOrgId = prefsResult.data?.active_org_id;
      const savedOrg = savedOrgId ? data.find(o => o.id === savedOrgId) : null;
      setActiveOrgState(savedOrg ?? data[0] ?? null);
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
    orgService.upsertUserPreferences(orgId); // fire-and-forget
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
