# Welcome to React Router!

A modern, production-ready template for building full-stack React applications using React Router.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/remix-run/react-router-templates/tree/main/default)

## Features

- 🚀 Server-side rendering
- ⚡️ Hot Module Replacement (HMR)
- 📦 Asset bundling and optimization
- 🔄 Data loading and mutations
- 🔒 TypeScript by default
- 🎉 TailwindCSS for styling
- 📖 [React Router docs](https://reactrouter.com/)

## Getting Started

### Installation

Install the dependencies:

```bash
npm install
```

### Environment Setup

1) Copy the example env file and fill in your Supabase credentials:

```bash
copy .env.example .env.local
```

Set the following (from your Supabase project settings):
- VITE_SUPABASE_URL
- VITE_SUPABASE_ANON_KEY

Note: The app now fails fast at startup if these are missing to avoid confusing runtime errors.

### Development

Start the development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:5173`.

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

### Docker Deployment

To build and run using Docker:

```bash
docker build -t my-app .

# Run the container
docker run -p 3000:3000 my-app
```

The containerized application can be deployed to any platform that supports Docker, including:

- AWS ECS
- Google Cloud Run
- Azure Container Apps
- Digital Ocean App Platform
- Fly.io
- Railway

### DIY Deployment

If you're familiar with deploying Node applications, the built-in app server is production-ready.

Make sure to deploy the output of `npm run build`

```
├── package.json
├── package-lock.json (or pnpm-lock.yaml, or bun.lockb)
├── build/
│   ├── client/    # Static assets
│   └── server/    # Server-side code
```

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

## Spec-Driven Development

This project is set up with [GitHub's Spec Kit](https://github.com/github/spec-kit) for spec-driven development, with GitHub Copilot CLI integration for enhanced AI assistance. The spec-kit helps you create structured specifications, implementation plans, and maintain consistency across your project.

### Available Spec-Kit Commands

Use these commands in your AI assistant (Claude, etc.) to follow a structured development approach:

- ✅ `/speckit.constitution` - Establish project principles and governance (COMPLETED v1.1.0)
- `/speckit.specify` - Create detailed project specifications  
- `/speckit.plan` - Generate implementation plans from specs
- `/speckit.tasks` - Break down plans into actionable tasks
- `/speckit.implement` - Execute implementation with guidance

### Optional Enhancement Commands

- `/speckit.clarify` - Ask structured questions to clarify ambiguous requirements
- `/speckit.analyze` - Generate consistency reports across artifacts
- `/speckit.checklist` - Create quality validation checklists

### Spec-Kit Management

```bash
# Check spec-kit tool installation
npm run spec:check

# Get help with spec-kit commands
npm run spec:help
```

### GitHub Copilot Integration

```bash
# Get AI-powered command suggestions
npm run copilot:suggest "deploy to production"

# Get explanations for complex commands
npm run copilot:explain "docker build -t my-app ."

# Use directly
gh copilot suggest "create a React component"
gh copilot explain "npm run build"
```

The spec-kit configuration is stored in `.specify/` and AI assistant integration is in `.claude/`. The `.claude/` directory is gitignored to prevent accidental credential leakage.

---

Built with ❤️ using React Router.
