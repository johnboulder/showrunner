<!--
Sync Impact Report:
Version: 1.0.0 → 1.1.0
Modified principles: Added VI. Cost-Efficient Architecture
Added sections: Cost-Efficient Architecture principle
Templates requiring updates: ✅ Plan template updated, ✅ Tasks template compatible
Follow-up TODOs: None
-->

# Showrunner Constitution

## Core Principles

### I. User-Centric Design
Every feature must serve the end user's workflow in show management, scheduling, and contact organization. Features must be intuitive for entertainment professionals who may not be technical. User experience takes precedence over technical convenience.

**Rationale**: Showrunner serves entertainment professionals who need efficient, reliable tools that don't interfere with their creative process.

### II. Authentication-First Security (NON-NEGOTIABLE)
All routes except public landing pages MUST be protected by authentication. User data isolation is mandatory - users can only access their own shows, schedules, and contacts. Password reset flows must be thoroughly tested and secure.

**Rationale**: Entertainment industry data is sensitive and personal. Security breaches can damage careers and relationships.

### III. Mobile-Responsive Interface
All components must work seamlessly on mobile devices. Show management often happens on-location where mobile is the primary interface. Bootstrap responsive design patterns are mandatory.

**Rationale**: Entertainment professionals are frequently mobile and need access to their tools anywhere.

### IV. Offline-First Data Management
Critical features like schedule viewing and contact lookup should work with cached data when network is unavailable. Data synchronization must be robust and handle conflicts gracefully.

**Rationale**: Entertainment venues often have poor connectivity, but the show must go on.

### V. Real-Time Collaboration
Multiple team members should be able to work on show management simultaneously. Changes should be reflected in real-time across all connected clients. Supabase real-time subscriptions are the preferred implementation.

**Rationale**: Show production involves teams that need coordinated, up-to-date information.

### VI. Cost-Efficient Architecture
Technology choices must prioritize cost-effectiveness and scalability within budget constraints. Prefer serverless and pay-per-use services over fixed-cost infrastructure. Optimize for minimal resource usage while maintaining performance standards. Architecture decisions must consider both development and operational costs.

**Rationale**: Entertainment professionals often work with tight budgets. The platform must remain affordable to operate while scaling efficiently with user growth.

## Technology Standards

### Stack Consistency
- Frontend: React Router 7 with TypeScript and Bootstrap for UI components
- Backend: Supabase for authentication, database, and real-time features (serverless, pay-per-use)
- Hosting: Static site deployment with CDN (Vercel, Netlify) for cost efficiency
- Styling: Bootstrap 5+ with custom CSS variables for theming (no premium UI libraries)
- State Management: React Context API for authentication, component state for UI (no expensive state libraries)
- Testing: Jest/React Testing Library for components, E2E testing for critical flows

### Performance Requirements
- Initial page load: < 3 seconds on 3G networks
- Route navigation: < 500ms for cached routes
- Real-time updates: < 1 second latency for collaborative features
- Mobile performance: 60 FPS scrolling on mid-range devices

### Cost Efficiency Requirements
- Supabase free tier optimization: <500MB database, <2GB bandwidth/month initially
- Static hosting preferred over server-based solutions (reduce operational costs)
- Image optimization and compression to minimize storage/bandwidth costs
- Lazy loading and code splitting to reduce initial bundle size and CDN costs
- Prefer built-in browser APIs over external libraries when possible

## Development Workflow

### Code Quality Gates
- TypeScript strict mode must pass without errors or warnings
- ESLint rules must pass without violations  
- All components must have proper accessibility attributes (ARIA labels, semantic HTML)
- Authentication flows must have comprehensive test coverage
- Real-time features require integration tests with Supabase
- Bundle size analysis must show no significant increases without justification
- New dependencies must be evaluated for cost impact and necessity

### Feature Development Process
1. Specification created using `/speckit.specify` command
2. Implementation plan created using `/speckit.plan` command with cost impact assessment
3. Tasks broken down using `/speckit.tasks` command
4. Implementation follows mobile-first responsive design
5. Authentication integration tested on all new routes
6. Real-time synchronization verified if applicable
7. Cost efficiency validated (bundle size, API usage, resource consumption)
8. Supabase free tier limits monitored and optimized

## Governance

This constitution supersedes all other development practices and decisions. All pull requests must demonstrate compliance with these principles, especially authentication requirements and mobile responsiveness.

Amendments require:
1. Documentation of the proposed change and rationale
2. Impact assessment on existing features and user workflows
3. Migration plan if breaking changes are involved
4. Team consensus and specification update

Complexity must be justified against user value. When in doubt, prioritize simplicity and user experience over technical elegance.

**Version**: 1.1.0 | **Ratified**: 2025-10-10 | **Last Amended**: 2025-10-10