// Simple Route Component Tests - Contacts and Schedule Pages
// Focused tests for basic route functionality without complex dependencies

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

// Mock ProtectedRoute to avoid auth complexities
jest.mock('../../components/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <div data-testid="protected-route">{children}</div>
}));

// Import the route components
import { contactsPage } from '../contacts';
import { schedulePage } from '../schedule';

// Test wrapper
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <MemoryRouter>
    {children}
  </MemoryRouter>
);

describe('Simple Route Components', () => {
  describe('Contacts Page', () => {
    it('should render without crashing', () => {
      expect(() => {
        render(
          <TestWrapper>
            {contactsPage.pageRoot}
          </TestWrapper>
        );
      }).not.toThrow();
    });

    it('should display contacts heading', () => {
      render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByText('Contacts')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Contacts');
    });

    it('should show contacts description', () => {
      render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByText('Manage your contacts here.')).toBeInTheDocument();
    });

    it('should be wrapped in ProtectedRoute', () => {
      render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
    });

    it('should have proper Bootstrap container structure', () => {
      render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      const container = document.querySelector('.container');
      expect(container).toBeInTheDocument();
      expect(container).toHaveClass('mt-4');
    });

    it('should have correct page configuration', () => {
      expect(contactsPage.path).toBe('/contacts');
      expect(contactsPage.name).toBe('Contacts');
      expect(contactsPage.description).toBe('Manage your contacts');
      expect(contactsPage.showInNav).toBe(true);
    });

    it('should have proper semantic structure', () => {
      render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      const heading = screen.getByRole('heading', { level: 1 });
      const paragraph = screen.getByText('Manage your contacts here.');

      expect(heading).toBeInTheDocument();
      expect(paragraph.tagName.toLowerCase()).toBe('p');
    });

    it('should be accessible', () => {
      render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      // Should have proper heading hierarchy
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toHaveAccessibleName('Contacts');
    });
  });

  describe('Schedule Page', () => {
    it('should render without crashing', () => {
      expect(() => {
        render(
          <TestWrapper>
            {schedulePage.pageRoot}
          </TestWrapper>
        );
      }).not.toThrow();
    });

    it('should display schedule heading', () => {
      render(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByText('Schedule')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Schedule');
    });

    it('should show schedule description', () => {
      render(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByText('View and manage your schedule here.')).toBeInTheDocument();
    });

    it('should be wrapped in ProtectedRoute', () => {
      render(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
    });

    it('should have proper Bootstrap container structure', () => {
      render(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      const container = document.querySelector('.container');
      expect(container).toBeInTheDocument();
      expect(container).toHaveClass('mt-4');
    });

    it('should have correct page configuration', () => {
      expect(schedulePage.path).toBe('/schedule');
      expect(schedulePage.name).toBe('Schedule');
      expect(schedulePage.description).toBe('View and manage your schedule');
      expect(schedulePage.showInNav).toBe(true);
    });

    it('should have proper semantic structure', () => {
      render(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      const heading = screen.getByRole('heading', { level: 1 });
      const paragraph = screen.getByText('View and manage your schedule here.');

      expect(heading).toBeInTheDocument();
      expect(paragraph.tagName.toLowerCase()).toBe('p');
    });

    it('should be accessible', () => {
      render(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      // Should have proper heading hierarchy
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toHaveAccessibleName('Schedule');
    });
  });

  describe('Page Configuration Consistency', () => {
    it('should have consistent page structure between routes', () => {
      const pages = [contactsPage, schedulePage];

      pages.forEach(page => {
        expect(page).toHaveProperty('path');
        expect(page).toHaveProperty('name');
        expect(page).toHaveProperty('pageRoot');
        expect(page).toHaveProperty('description');
        expect(page).toHaveProperty('showInNav');

        expect(typeof page.path).toBe('string');
        expect(typeof page.name).toBe('string');
        expect(typeof page.description).toBe('string');
        expect(typeof page.showInNav).toBe('boolean');
        expect(React.isValidElement(page.pageRoot)).toBe(true);
      });
    });

    it('should have unique paths', () => {
      const paths = [contactsPage.path, schedulePage.path];
      const uniquePaths = new Set(paths);
      
      expect(uniquePaths.size).toBe(paths.length);
    });

    it('should have navigation enabled for both pages', () => {
      expect(contactsPage.showInNav).toBe(true);
      expect(schedulePage.showInNav).toBe(true);
    });

    it('should have descriptive names', () => {
      expect(contactsPage.name).toMatch(/^[A-Z]/); // Starts with capital
      expect(schedulePage.name).toMatch(/^[A-Z]/); // Starts with capital
      
      expect(contactsPage.description).toContain('contact');
      expect(schedulePage.description).toContain('schedule');
    });
  });

  describe('Component Integration', () => {
    it('should render both pages in sequence without conflicts', () => {
      const { rerender } = render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByText('Contacts')).toBeInTheDocument();

      rerender(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      expect(screen.getByText('Schedule')).toBeInTheDocument();
      expect(screen.queryByText('Contacts')).not.toBeInTheDocument();
    });

    it('should maintain component stability across re-renders', () => {
      const { rerender } = render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      const initialHeading = screen.getByRole('heading', { level: 1 });
      expect(initialHeading).toHaveTextContent('Contacts');

      rerender(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      const rerenderedHeading = screen.getByRole('heading', { level: 1 });
      expect(rerenderedHeading).toHaveTextContent('Contacts');
    });

    it('should handle unmounting cleanly', () => {
      const { unmount } = render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      expect(() => unmount()).not.toThrow();
    });
  });

  describe('Bootstrap Styling', () => {
    it('should use Bootstrap container classes correctly', () => {
      render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      const container = document.querySelector('.container');
      expect(container).toHaveClass('container', 'mt-4');
    });

    it('should maintain consistent spacing across pages', () => {
      const { rerender } = render(
        <TestWrapper>
          {contactsPage.pageRoot}
        </TestWrapper>
      );

      let container = document.querySelector('.container');
      expect(container).toHaveClass('mt-4');

      rerender(
        <TestWrapper>
          {schedulePage.pageRoot}
        </TestWrapper>
      );

      container = document.querySelector('.container');
      expect(container).toHaveClass('mt-4');
    });
  });
});