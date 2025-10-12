// Root Component and Application Tests
// Testing the main app component and error boundaries

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

// Mock the context providers
jest.mock('../contexts/SupabaseAuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="auth-provider">{children}</div>,
}));

jest.mock('../contexts/RoleContext', () => ({
  RoleProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="role-provider">{children}</div>,
}));

// Mock NavBar component
jest.mock('../components/NavBar', () => ({
  NavBar: () => <nav data-testid="navbar">NavBar</nav>,
}));

// Mock React Router components
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  Outlet: () => <div data-testid="outlet">Main Content</div>,
  Links: () => <div data-testid="links">Links</div>,
  Meta: () => <div data-testid="meta">Meta</div>,
  Scripts: () => <div data-testid="scripts">Scripts</div>,
  ScrollRestoration: () => <div data-testid="scroll-restoration">ScrollRestoration</div>,
  isRouteErrorResponse: jest.fn(),
}));

// Test wrapper that doesn't interfere with the component structure
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div>{children}</div>
);

describe('Root Component and Application Structure', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Layout Component', () => {
    let LayoutComponent: React.ComponentType<{ children: React.ReactNode }>;

    beforeEach(async () => {
      const module = await import('../root');
      LayoutComponent = module.Layout;
    });

    it('should render HTML structure with proper head elements', () => {
      const { container } = render(
        <LayoutComponent>
          <div>Test Content</div>
        </LayoutComponent>
      );

      const htmlElement = container.querySelector('html');
      expect(htmlElement).toBeInTheDocument();
      expect(htmlElement).toHaveAttribute('lang', 'en');

      const head = container.querySelector('head');
      expect(head).toBeInTheDocument();

      const metaCharset = container.querySelector('meta[charset="utf-8"]');
      expect(metaCharset).toBeInTheDocument();

      const metaViewport = container.querySelector('meta[name="viewport"]');
      expect(metaViewport).toBeInTheDocument();
      expect(metaViewport).toHaveAttribute('content', 'width=device-width, initial-scale=1');
    });

    it('should include React Router components in head', () => {
      render(
        <LayoutComponent>
          <div>Test Content</div>
        </LayoutComponent>
      );

      expect(screen.getByTestId('meta')).toBeInTheDocument();
      expect(screen.getByTestId('links')).toBeInTheDocument();
    });

    it('should include React Router components in body', () => {
      render(
        <LayoutComponent>
          <div>Test Content</div>
        </LayoutComponent>
      );

      expect(screen.getByTestId('scroll-restoration')).toBeInTheDocument();
      expect(screen.getByTestId('scripts')).toBeInTheDocument();
    });

    it('should render children content', () => {
      render(
        <LayoutComponent>
          <div data-testid="test-content">Custom Content</div>
        </LayoutComponent>
      );

      expect(screen.getByTestId('test-content')).toBeInTheDocument();
      expect(screen.getByText('Custom Content')).toBeInTheDocument();
    });

    it('should have proper HTML document structure', () => {
      const { container } = render(
        <LayoutComponent>
          <div>Content</div>
        </LayoutComponent>
      );

      const htmlElement = container.querySelector('html');
      const head = container.querySelector('head');
      const body = container.querySelector('body');

      expect(htmlElement).toBeInTheDocument();
      expect(head).toBeInTheDocument();
      expect(body).toBeInTheDocument();

      // Verify structure hierarchy
      expect(htmlElement).toContainElement(head);
      expect(htmlElement).toContainElement(body);
    });
  });

  describe('App Component', () => {
    let AppComponent: React.ComponentType;

    beforeEach(async () => {
      const module = await import('../root');
      AppComponent = module.default;
    });

    it('should render app with proper provider hierarchy', () => {
      render(
        <TestWrapper>
          <AppComponent />
        </TestWrapper>
      );

      // Check that providers are nested correctly
      const authProvider = screen.getByTestId('auth-provider');
      const roleProvider = screen.getByTestId('role-provider');
      
      expect(authProvider).toBeInTheDocument();
      expect(roleProvider).toBeInTheDocument();
      expect(authProvider).toContainElement(roleProvider);
    });

    it('should include NavBar component', () => {
      render(
        <TestWrapper>
          <AppComponent />
        </TestWrapper>
      );

      expect(screen.getByTestId('navbar')).toBeInTheDocument();
      expect(screen.getByText('NavBar')).toBeInTheDocument();
    });

    it('should include Outlet for nested routes', () => {
      render(
        <TestWrapper>
          <AppComponent />
        </TestWrapper>
      );

      expect(screen.getByTestId('outlet')).toBeInTheDocument();
      expect(screen.getByText('Main Content')).toBeInTheDocument();
    });

    it('should have correct component hierarchy', () => {
      render(
        <TestWrapper>
          <AppComponent />
        </TestWrapper>
      );

      // AuthProvider should contain RoleProvider which contains NavBar and Outlet
      const authProvider = screen.getByTestId('auth-provider');
      const roleProvider = screen.getByTestId('role-provider');
      const navbar = screen.getByTestId('navbar');
      const outlet = screen.getByTestId('outlet');

      expect(authProvider).toContainElement(roleProvider);
      expect(roleProvider).toContainElement(navbar);
      expect(roleProvider).toContainElement(outlet);
    });
  });

  describe('ErrorBoundary Component', () => {
    let ErrorBoundaryComponent: any;

    beforeEach(async () => {
      const module = await import('../root');
      ErrorBoundaryComponent = module.ErrorBoundary;
    });

    describe('404 Error Handling', () => {
      it('should handle 404 route error responses', () => {
        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(true);

        const mockError = {
          status: 404,
          statusText: 'Not Found',
        };

        render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        expect(screen.getByText('404')).toBeInTheDocument();
        expect(screen.getByText('The requested page could not be found.')).toBeInTheDocument();
      });

      it('should have proper styling for 404 page', () => {
        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(true);

        const mockError = { status: 404 };

        const { container } = render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        const main = container.querySelector('main');
        expect(main).toBeInTheDocument();
        expect(main).toHaveClass('pt-16', 'p-4', 'container', 'mx-auto');
      });
    });

    describe('General Error Handling', () => {
      it('should handle general route error responses', () => {
        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(true);

        const mockError = {
          status: 500,
          statusText: 'Internal Server Error',
        };

        render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        expect(screen.getByText('Error')).toBeInTheDocument();
        expect(screen.getByText('Internal Server Error')).toBeInTheDocument();
      });

      it('should handle route errors without statusText', () => {
        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(true);

        const mockError = {
          status: 500,
          statusText: '',
        };

        render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        expect(screen.getByText('Error')).toBeInTheDocument();
        expect(screen.getByText('An unexpected error occurred.')).toBeInTheDocument();
      });
    });

    describe('Development Error Handling', () => {
      it('should show error details in development mode', () => {
        // Mock development environment
        const originalEnv = process.env.NODE_ENV;
        Object.defineProperty(globalThis, 'import', {
          value: { meta: { env: { DEV: true } } },
          configurable: true,
        });

        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(false);

        const mockError = new Error('Test error message');
        mockError.stack = 'Error stack trace\n  at test:1:1';

        render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        expect(screen.getByText('Test error message')).toBeInTheDocument();
        expect(screen.getByText('Error stack trace\n  at test:1:1')).toBeInTheDocument();

        // Cleanup
        process.env.NODE_ENV = originalEnv;
      });

      it('should not show stack trace in production', () => {
        // Mock production environment
        Object.defineProperty(globalThis, 'import', {
          value: { meta: { env: { DEV: false } } },
          configurable: true,
        });

        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(false);

        const mockError = new Error('Test error message');
        mockError.stack = 'Error stack trace';

        render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        expect(screen.getByText('Oops!')).toBeInTheDocument();
        expect(screen.getByText('An unexpected error occurred.')).toBeInTheDocument();
        expect(screen.queryByText('Error stack trace')).not.toBeInTheDocument();
      });
    });

    describe('Default Error Handling', () => {
      it('should handle non-Error objects gracefully', () => {
        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(false);

        const mockError = 'String error';

        render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        expect(screen.getByText('Oops!')).toBeInTheDocument();
        expect(screen.getByText('An unexpected error occurred.')).toBeInTheDocument();
      });

      it('should handle null/undefined errors', () => {
        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(false);

        render(
          <TestWrapper>
            <ErrorBoundaryComponent error={null} />
          </TestWrapper>
        );

        expect(screen.getByText('Oops!')).toBeInTheDocument();
        expect(screen.getByText('An unexpected error occurred.')).toBeInTheDocument();
      });
    });

    describe('Error Page Structure', () => {
      it('should have proper semantic HTML structure', () => {
        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(true);

        const mockError = { status: 404 };

        const { container } = render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        const main = container.querySelector('main');
        const heading = container.querySelector('h1');
        const paragraph = container.querySelector('p');

        expect(main).toBeInTheDocument();
        expect(heading).toBeInTheDocument();
        expect(paragraph).toBeInTheDocument();

        expect(main).toContainElement(heading);
        expect(main).toContainElement(paragraph);
      });

      it('should include stack trace in proper pre/code elements when available', () => {
        Object.defineProperty(globalThis, 'import', {
          value: { meta: { env: { DEV: true } } },
          configurable: true,
        });

        const { isRouteErrorResponse } = require('react-router');
        isRouteErrorResponse.mockReturnValue(false);

        const mockError = new Error('Test error');
        mockError.stack = 'Stack trace content';

        const { container } = render(
          <TestWrapper>
            <ErrorBoundaryComponent error={mockError} />
          </TestWrapper>
        );

        const pre = container.querySelector('pre');
        const code = container.querySelector('code');

        expect(pre).toBeInTheDocument();
        expect(code).toBeInTheDocument();
        expect(pre).toContainElement(code);
        expect(code).toHaveTextContent('Stack trace content');
      });
    });
  });

  describe('Links Function', () => {
    let linksFunction: () => any[];

    beforeEach(async () => {
      const module = await import('../root');
      linksFunction = module.links;
    });

    it('should return proper link configuration', () => {
      const links = linksFunction();

      expect(Array.isArray(links)).toBe(true);
      expect(links.length).toBeGreaterThan(0);

      // Check for Google Fonts preconnect
      const googleFontsPreconnect = links.find(link => 
        link.rel === 'preconnect' && link.href === 'https://fonts.googleapis.com'
      );
      expect(googleFontsPreconnect).toBeDefined();

      // Check for Google Fonts Gstatic preconnect
      const gstaticPreconnect = links.find(link => 
        link.rel === 'preconnect' && link.href === 'https://fonts.gstatic.com'
      );
      expect(gstaticPreconnect).toBeDefined();
      expect(gstaticPreconnect.crossOrigin).toBe('anonymous');

      // Check for Google Fonts stylesheet
      const googleFontsStylesheet = links.find(link => 
        link.rel === 'stylesheet' && link.href.includes('fonts.googleapis.com')
      );
      expect(googleFontsStylesheet).toBeDefined();

      // Check for Bootstrap CSS
      const bootstrapStylesheet = links.find(link => 
        link.rel === 'stylesheet' && link.href.includes('bootstrap')
      );
      expect(bootstrapStylesheet).toBeDefined();
    });

    it('should include all required external resources', () => {
      const links = linksFunction();

      const hrefs = links.map(link => link.href);
      
      expect(hrefs).toContain('https://fonts.googleapis.com');
      expect(hrefs).toContain('https://fonts.gstatic.com');
      expect(hrefs.some(href => href.includes('fonts.googleapis.com/css2'))).toBe(true);
      expect(hrefs.some(href => href.includes('bootstrap'))).toBe(true);
    });
  });
});