import React from 'react';
import { NavDropdown } from 'react-bootstrap';
import { useOrg } from '~/contexts/org-context';

export const OrgSwitcher: React.FC = () => {
  const { activeOrg, organizations, setActiveOrg } = useOrg();

  if (organizations.length === 0) {
    return null;
  }

  if (organizations.length === 1) {
    return (
      <span
        className="navbar-text text-truncate d-inline-block align-middle"
        style={{ maxWidth: '180px' }}
        title={activeOrg?.name}
      >
        {activeOrg?.name}
      </span>
    );
  }

  return (
    <NavDropdown title={activeOrg?.name ?? 'Select Org'} id="org-switcher">
      {organizations.map(org => (
        <NavDropdown.Item
          key={org.id}
          active={org.id === activeOrg?.id}
          onClick={() => setActiveOrg(org.id)}
        >
          {org.name}
        </NavDropdown.Item>
      ))}
    </NavDropdown>
  );
};
