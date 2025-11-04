# Context Capsules - Web UI

Modern web interface for managing Context Capsules - AI expertise packages that work across Claude, GPT, and Ollama.

## Features

- 📊 **Dashboard** - Overview of all your capsules with stats
- 📦 **Capsule Management** - Create, view, edit, and delete capsules
- 🔍 **Search & Filter** - Find capsules quickly
- 📤 **Export** - Download capsules as Markdown files
- 🚀 **Deployments** - Deploy to Claude, GPT, Ollama (Coming in Sprint 2)

## Tech Stack

- **React 18** - Modern UI library
- **TypeScript** - Type-safe development
- **Vite** - Lightning-fast build tool
- **TailwindCSS** - Utility-first styling
- **TanStack Query** - Data fetching & caching
- **React Router** - Client-side routing
- **Axios** - HTTP client

## Getting Started

### Install Dependencies

```bash
cd web
npm install
```

### Run Development Server

```bash
npm run dev
```

The web UI will be available at **http://localhost:3000**

> **Note:** Make sure the API server is running on port 3001

### Build for Production

```bash
npm run build
npm run preview
```

## Project Structure

```
web/
├── src/
│   ├── components/
│   │   ├── Layout.tsx          # Main layout with navigation
│   │   └── ui/                 # Reusable UI components
│   │       ├── Button.tsx
│   │       └── Card.tsx
│   ├── lib/
│   │   ├── api.ts              # API client
│   │   └── utils.ts            # Utility functions
│   ├── pages/
│   │   ├── Dashboard.tsx       # Home page with stats
│   │   ├── CapsuleDetail.tsx   # View capsule details
│   │   ├── CapsuleCreate.tsx   # Create new capsule
│   │   └── CapsuleEdit.tsx     # Edit existing capsule
│   ├── App.tsx                 # Main app component
│   ├── main.tsx                # Entry point
│   └── index.css               # Global styles
├── package.json
├── vite.config.ts
└── tailwind.config.js
```

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

### API Integration

The web UI communicates with the Express API server (port 3001) via:

- `GET /api/capsules` - List all capsules
- `GET /api/capsules/:id` - Get capsule by ID
- `POST /api/capsules` - Create new capsule
- `PUT /api/capsules/:id` - Update capsule
- `DELETE /api/capsules/:id` - Delete capsule
- `GET /api/capsules/:id/export` - Export as Markdown

## Coming Soon

- ✏️ Rich markdown editor with live preview
- 🚀 Deployment management (Sprint 2)
- 📊 Analytics and usage tracking
- 🔄 Version history visualization
- 🌙 Dark mode toggle
- 🔍 Advanced search with filters
- 📥 Drag & drop file import

## Screenshots

### Dashboard
Clean, modern interface showing all your capsules at a glance with quick stats.

### Capsule Detail
View complete capsule information including metadata, content, and deployments.

## Support

For issues or questions:
- Check the [main docs](../docs/)
- Open an issue on GitHub
- Join our Discord community
