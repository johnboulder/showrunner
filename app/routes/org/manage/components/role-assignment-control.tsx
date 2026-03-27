import React, { useState } from 'react';
import { Form, Button } from 'react-bootstrap';
import type { OrgRole } from '~/types/org-types';

interface RoleAssignmentControlProps {
  currentRole: OrgRole;
  isLastAdmin: boolean;
  onRoleChange: (role: OrgRole) => void;
}

export const RoleAssignmentControl: React.FC<RoleAssignmentControlProps> = ({
  currentRole,
  isLastAdmin,
  onRoleChange,
}) => {
  const [selectedRole, setSelectedRole] = useState<OrgRole>(currentRole);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = () => {
    if (isLastAdmin && currentRole === 'producer-admin' && selectedRole !== 'producer-admin') {
      setErrorMsg('Cannot demote the last admin. Assign another admin first.');
      return;
    }
    setErrorMsg(null);
    onRoleChange(selectedRole);
  };

  return (
    <div className="d-flex align-items-center gap-2">
      <Form.Select
        size="sm"
        value={selectedRole}
        onChange={e => setSelectedRole(e.target.value as OrgRole)}
        style={{ width: 'auto' }}
      >
        <option value="producer-user">producer-user</option>
        <option value="producer-admin">producer-admin</option>
      </Form.Select>
      <Button size="sm" onClick={handleSave}>Save</Button>
      {errorMsg && <Form.Text className="text-danger ms-2">{errorMsg}</Form.Text>}
    </div>
  );
};
