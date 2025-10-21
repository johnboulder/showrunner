// __mocks__/@supabase/supabase-js.js
// This file provides a Jest manual mock for '@supabase/supabase-js'

const mockData = {
  users: [
    { id: 'user1', name: 'Alice' },
    { id: 'user2', name: 'Bob' },
  ],
  posts: [
    { id: 'post1', title: 'Supabase is great', author_id: 'user1' },
    { id: 'post2', title: 'Testing with Jest', author_id: 'user2' },
  ],
};

const createClient = jest.fn(() => ({
  from: jest.fn((tableName) => ({
    select: jest.fn(() => ({
      eq: jest.fn((column, value) => {
        const filteredData = (mockData[tableName] || []).filter(item => item[column] === value);
        return { data: filteredData, error: null };
      }),
      single: jest.fn(() => {
        if (mockData[tableName] && mockData[tableName].length > 0) {
          return { data: mockData[tableName][0], error: null };
        }
        return { data: null, error: { message: 'No data found' } };
      }),
      // Simple passthrough for tests that may chain .order before resolving
      order: jest.fn(() => ({ data: mockData[tableName] || [], error: null })),
      data: mockData[tableName] || [],
      error: null,
    })),
    insert: jest.fn((newData) => {
      const next = Array.isArray(newData) ? newData : [newData];
      const created = next.map(item => ({ id: `mock-${Date.now()}`, ...item }));
      mockData[tableName] = [...(mockData[tableName] || []), ...created];
      return { data: created, error: null };
    }),
    update: jest.fn((updates) => ({
      eq: jest.fn((column, value) => {
        const updatedItems = (mockData[tableName] || []).map(item => {
          if (item[column] === value) {
            return { ...item, ...updates };
          }
          return item;
        });
        mockData[tableName] = updatedItems;
        return { data: updatedItems.filter(item => item[column] === value), error: null };
      }),
    })),
    delete: jest.fn(() => ({
      eq: jest.fn((column, value) => {
        mockData[tableName] = (mockData[tableName] || []).filter(item => item[column] !== value);
        return { data: null, error: null };
      }),
    })),
  })),
  auth: {
    signUp: jest.fn().mockResolvedValue({ data: { user: null, session: null }, error: null }),
    signInWithPassword: jest.fn().mockResolvedValue({ data: { user: { id: 'mockUserId' }, session: {} }, error: null }),
    signOut: jest.fn().mockResolvedValue({ error: null }),
    resetPasswordForEmail: jest.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: jest.fn().mockResolvedValue({ data: { user: { id: 'mockUserId' } }, error: null }),
    getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'mockUserId' } }, error: null }),
    getSession: jest.fn().mockResolvedValue({ data: { session: { access_token: 'mock-token' } }, error: null }),
  },
  rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
  channel: jest.fn(() => ({
    on: jest.fn().mockReturnThis(),
    subscribe: jest.fn().mockReturnValue({ unsubscribe: jest.fn() })
  })),
}));

module.exports = { createClient };