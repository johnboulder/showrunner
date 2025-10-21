// Welcome Component Tests
// Testing the welcome/landing page component

import React from 'react';
import { render, screen } from '@testing-library/react';
import { Welcome as WelcomeComponent } from '../welcome';

describe('Welcome Component', () => {

  describe('Component Rendering', () => {
    it('should render without crashing', () => {
      console.log('Test: render without crashing - start');
      let thrown: unknown = undefined;
      try {
        render(<WelcomeComponent />);
        console.log('Test: render without crashing - after render');
      } catch (e) {
        thrown = e;
        console.error('Render threw error:', e);
      }
      expect(thrown).toBeUndefined();

      // Check for the "What's next?" text
      expect(screen.getByText(/What's next/)).toBeInTheDocument();
    });

    it('should have proper semantic HTML structure', () => {
      const { container } = render(<WelcomeComponent />);

      const main = container.querySelector('main');
      const header = container.querySelector('header');
      const nav = container.querySelector('nav');

      expect(main).toBeInTheDocument();
      expect(header).toBeInTheDocument();
      expect(nav).toBeInTheDocument();
    });

    it('should have proper CSS classes for styling', () => {
      const { container } = render(<WelcomeComponent />);

      const main = container.querySelector('main');
      expect(main).toHaveClass('flex', 'items-center', 'justify-center', 'pt-16', 'pb-4');
    });
  });

  describe('Logo Display', () => {
    it('should display both light and dark logos', () => {
      render(<WelcomeComponent />);

      const logos = screen.getAllByAltText('React Router');
      expect(logos).toHaveLength(2);

      // Light logo (visible by default)
      const lightLogo = logos.find(logo => 
        logo.className.includes('block') && logo.className.includes('dark:hidden')
      );
      expect(lightLogo).toBeInTheDocument();

      // Dark logo (hidden by default, shown in dark mode)
      const darkLogo = logos.find(logo => 
        logo.className.includes('hidden') && logo.className.includes('dark:block')
      );
      expect(darkLogo).toBeInTheDocument();
    });

    it('should have proper logo container styling', () => {
      const { container } = render(<WelcomeComponent />);

      const logoContainer = container.querySelector('.w-\\[500px\\]');
      expect(logoContainer).toBeInTheDocument();
      expect(logoContainer).toHaveClass('max-w-[100vw]', 'p-4');
    });
  });

  describe('Navigation Links', () => {
    it('should display "What\'s next?" section', () => {
      render(<WelcomeComponent />);
      expect(screen.getByText("What's next?")).toBeInTheDocument();
    });

    it('should display React Router Docs link', () => {
      render(<WelcomeComponent />);
      
      const docsLink = screen.getByText('React Router Docs');
      expect(docsLink).toBeInTheDocument();
      expect(docsLink.closest('a')).toHaveAttribute('href', 'https://reactrouter.com/docs');
      expect(docsLink.closest('a')).toHaveAttribute('target', '_blank');
      expect(docsLink.closest('a')).toHaveAttribute('rel', 'noreferrer');
    });

    it('should display Discord link', () => {
      render(<WelcomeComponent />);
      
      const discordLink = screen.getByText('Join Discord');
      expect(discordLink).toBeInTheDocument();
      expect(discordLink.closest('a')).toHaveAttribute('href', 'https://rmx.as/discord');
      expect(discordLink.closest('a')).toHaveAttribute('target', '_blank');
      expect(discordLink.closest('a')).toHaveAttribute('rel', 'noreferrer');
    });

    it('should have proper link styling', () => {
      render(<WelcomeComponent />);
      
      const links = screen.getAllByRole('link');
      
      links.forEach(link => {
        expect(link).toHaveClass(
          'group', 'flex', 'items-center', 'gap-3', 'self-stretch', 'p-3',
          'leading-normal', 'text-blue-700', 'hover:underline', 'dark:text-blue-500'
        );
      });
    });
  });

  describe('Icons', () => {
    it('should display SVG icons for each resource link', () => {
      const { container } = render(<WelcomeComponent />);
      
      const svgElements = container.querySelectorAll('svg');
      expect(svgElements.length).toBeGreaterThan(0);
      
      svgElements.forEach(svg => {
        expect(svg).toHaveAttribute('width');
        expect(svg).toHaveAttribute('height');
        expect(svg).toHaveAttribute('viewBox');
      });
    });

    it('should have proper icon styling classes', () => {
      const { container } = render(<WelcomeComponent />);
      
      const svgElements = container.querySelectorAll('svg');
      
      svgElements.forEach(svg => {
        expect(svg).toHaveClass('stroke-gray-600', 'group-hover:stroke-current', 'dark:stroke-gray-300');
      });
    });
  });

  describe('Layout and Responsive Design', () => {
    it('should have responsive navigation container', () => {
      const { container } = render(<WelcomeComponent />);
      
      const navContainer = container.querySelector('.max-w-\\[300px\\]');
      expect(navContainer).toBeInTheDocument();
      expect(navContainer).toHaveClass('w-full', 'space-y-6', 'px-4');
    });

    it('should have proper border and padding on navigation', () => {
      const { container } = render(<WelcomeComponent />);
      
      const nav = container.querySelector('nav');
      expect(nav).toHaveClass(
        'rounded-3xl', 'border', 'border-gray-200', 'p-6', 
        'dark:border-gray-700', 'space-y-4'
      );
    });

    it('should have proper text styling for description', () => {
      render(<WelcomeComponent />);
      
      const description = screen.getByText("What's next?");
      expect(description).toHaveClass(
        'leading-6', 'text-gray-700', 'dark:text-gray-200', 'text-center'
      );
    });
  });

  describe('Accessibility', () => {
    it('should have proper alt text for logos', () => {
      render(<WelcomeComponent />);
      
      const logos = screen.getAllByAltText('React Router');
      expect(logos).toHaveLength(2);
    });

    it('should have semantic HTML structure', () => {
      const { container } = render(<WelcomeComponent />);
      
      expect(container.querySelector('main')).toBeInTheDocument();
      expect(container.querySelector('header')).toBeInTheDocument();
      expect(container.querySelector('nav')).toBeInTheDocument();
      expect(container.querySelector('ul')).toBeInTheDocument();
    });

    it('should have external links with proper security attributes', () => {
      render(<WelcomeComponent />);
      
      const links = screen.getAllByRole('link');
      
      links.forEach(link => {
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noreferrer');
      });
    });
  });

  describe('Dark Mode Support', () => {
    it('should have dark mode classes for logo switching', () => {
      const { container } = render(<WelcomeComponent />);
      
      const logos = container.querySelectorAll('img[alt="React Router"]');
      
      // Light logo should be visible by default, hidden in dark mode
      const lightLogo = Array.from(logos).find(img => 
        img.className.includes('block') && img.className.includes('dark:hidden')
      );
      expect(lightLogo).toBeInTheDocument();
      
      // Dark logo should be hidden by default, visible in dark mode
      const darkLogo = Array.from(logos).find(img => 
        img.className.includes('hidden') && img.className.includes('dark:block')
      );
      expect(darkLogo).toBeInTheDocument();
    });

    it('should have dark mode text colors', () => {
      render(<WelcomeComponent />);
      
      const description = screen.getByText("What's next?");
      expect(description).toHaveClass('text-gray-700', 'dark:text-gray-200');
      
      const links = screen.getAllByRole('link');
      links.forEach(link => {
        expect(link).toHaveClass('text-blue-700', 'dark:text-blue-500');
      });
    });

    it('should have dark mode border colors', () => {
      const { container } = render(<WelcomeComponent />);
      
      const nav = container.querySelector('nav');
      expect(nav).toHaveClass('border-gray-200', 'dark:border-gray-700');
    });
  });
});