import React from 'react';
import { NavDropdown } from 'react-bootstrap';
import { useNavigate } from 'react-router';
import { FiSettings } from 'react-icons/fi';
import { useOrg } from '~/contexts/org-context';
import { useRole } from '~/contexts/role-context';

export const OrgSwitcher: React.FC = () => {
  const { activeOrg, organizations, setActiveOrg } = useOrg();
  const { orgMemberships } = useRole();
  const navigate = useNavigate();

  if (organizations.length === 0) {
    return null;
  }

  const currentRole = orgMemberships.find(m => m.orgId === activeOrg?.id)?.role;
  const isAdmin = currentRole === 'producer-admin';

  return (
    <NavDropdown
      title={activeOrg?.name ?? 'Select Org'}
      id="org-switcher"
      style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
    >
      {organizations.map(org => (
        <NavDropdown.Item
          key={org.id}
          active={org.id === activeOrg?.id}
          onClick={() => {
            if (org.id !== activeOrg?.id) {
              setActiveOrg(org.id);
            }
          }}
        >
          {org.name}
        </NavDropdown.Item>
      ))}
      {isAdmin && (
        <>
          <NavDropdown.Divider />
          <NavDropdown.Item
            className="text-primary"
            onClick={() => navigate(`/org/${activeOrg!.id}/members`)}
          >
            <FiSettings className="me-1" />
            Manage Organization
          </NavDropdown.Item>
        </>
      )}
    </NavDropdown>
  );
};
