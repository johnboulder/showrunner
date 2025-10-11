// Basic Jest globals are available without import in ts-jest

// Simple test to verify TDD setup is working
describe('Test Setup', () => {
  it('should be able to run basic tests', () => {
    expect(1 + 1).toBe(2);
  });

  it('should have access to DOM environment', () => {
    const element = document.createElement('div');
    expect(element).toBeDefined();
    expect(element.tagName).toBe('DIV');
  });
});

// Test role hierarchy logic (following TDD - test first)
describe('Role Hierarchy', () => {
  const ROLE_HIERARCHY = {
    admin: 4,
    moderator: 3,
    producer: 2,
    performer: 1
  };

  const hasRoleOrHigher = (userRole: string, requiredRole: string): boolean => {
    const userLevel = ROLE_HIERARCHY[userRole as keyof typeof ROLE_HIERARCHY] || 0;
    const requiredLevel = ROLE_HIERARCHY[requiredRole as keyof typeof ROLE_HIERARCHY] || 0;
    return userLevel >= requiredLevel;
  };

  describe('admin role', () => {
    it('should have access to all roles', () => {
      expect(hasRoleOrHigher('admin', 'admin')).toBe(true);
      expect(hasRoleOrHigher('admin', 'moderator')).toBe(true);
      expect(hasRoleOrHigher('admin', 'producer')).toBe(true);
      expect(hasRoleOrHigher('admin', 'performer')).toBe(true);
    });
  });

  describe('moderator role', () => {
    it('should not have admin access', () => {
      expect(hasRoleOrHigher('moderator', 'admin')).toBe(false);
    });

    it('should have access to moderator and below', () => {
      expect(hasRoleOrHigher('moderator', 'moderator')).toBe(true);
      expect(hasRoleOrHigher('moderator', 'producer')).toBe(true);
      expect(hasRoleOrHigher('moderator', 'performer')).toBe(true);
    });
  });

  describe('producer role', () => {
    it('should not have admin or moderator access', () => {
      expect(hasRoleOrHigher('producer', 'admin')).toBe(false);
      expect(hasRoleOrHigher('producer', 'moderator')).toBe(false);
    });

    it('should have access to producer and below', () => {
      expect(hasRoleOrHigher('producer', 'producer')).toBe(true);
      expect(hasRoleOrHigher('producer', 'performer')).toBe(true);
    });
  });

  describe('performer role', () => {
    it('should only have performer access', () => {
      expect(hasRoleOrHigher('performer', 'admin')).toBe(false);
      expect(hasRoleOrHigher('performer', 'moderator')).toBe(false);
      expect(hasRoleOrHigher('performer', 'producer')).toBe(false);
      expect(hasRoleOrHigher('performer', 'performer')).toBe(true);
    });
  });
});