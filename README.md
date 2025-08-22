# Mini Trello - Real-time Collaborative Project Management

A modern, real-time project management application built with TypeScript, featuring drag-and-drop functionality, live collaboration, and server-sent events for instant updates.

## 🚀 Tech Stack & Architecture

### Frontend (Next.js 15)

The frontend is built with **Next.js 15** using the new **App Router** architecture, providing excellent performance with React Server Components and modern TypeScript support. **TanStack Query v5** powers the data fetching with intelligent caching, optimistic updates, and real-time synchronization. The UI leverages **@dnd-kit** for smooth drag-and-drop interactions and a custom **Radix UI-based design system** built with **Tailwind CSS** for consistent, accessible components.

### Backend (Express.js + Prisma)

The backend follows a clean **MVC architecture** with **Express.js** and **TypeScript**, ensuring type safety throughout the application. **Prisma ORM** manages PostgreSQL database operations with automatic migrations and type-safe queries. **Server-Sent Events (SSE)** provide real-time updates without the complexity of WebSockets, while **JWT authentication** secures all endpoints. The **Turbo monorepo** structure enables shared types and utilities across packages.

## 🏗️ Project Structure

```
mini-trello/
├── apps/
│   ├── server/              # Express.js API server
│   │   ├── prisma/          # Database schema & migrations
│   │   ├── src/
│   │   │   ├── controllers/ # Business logic handlers
│   │   │   ├── routes/      # API endpoint definitions
│   │   │   ├── middleware/  # Authentication & error handling
│   │   │   ├── services/    # SSE & external services
│   │   │   └── lib/         # Database & utilities
│   │   └── README.md
│   └── web/                 # Next.js frontend
│       ├── app/             # App Router pages
│       ├── components/      # React components
│       ├── hooks/           # Custom React hooks
│       ├── lib/             # API clients & utilities
│       └── store/           # Zustand state management
├── packages/
│   ├── design-system/       # Shared UI components
│   ├── eslint-config/       # Shared ESLint configuration
│   ├── types/               # Shared TypeScript types
│   └── typescript-config/   # Shared TypeScript configuration
└── pnpm-workspace.yaml      # Monorepo configuration
```

## 🚀 Quick Start

### Prerequisites

- **Node.js 20+** and **pnpm** (package manager)
- **PostgreSQL 17** database server
- **Git** for version control

### 1. Clone and Install

```bash
# Clone the repository
git clone <repository-url>
cd mini-trello

# Install dependencies using pnpm (required for monorepo)
pnpm install
```

### 2. Database Setup

```bash
# Start PostgreSQL service (ensure it's running on localhost:5433)
# Create database 'postgres' with user 'postgres' and password 'postgres'

# Navigate to server directory
cd apps/server

# Copy environment variables
cp ../../.env.example .env

# Run database migrations
pnpm run db:migrate

# Seed database with sample data
pnpm run db:seed

# (Optional) Open Prisma Studio to view data
pnpm run db:studio
```

### 3. Configure Environment Variables

**Backend** (`apps/server/.env`):

```env
# Database Connection
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/postgres?schema=public"

# Server Configuration
PORT=8000
NODE_ENV=development

# JWT Authentication
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="24h"

# CORS Configuration
CORS_ORIGIN="http://localhost:3000"

# Unsplash Integration (Optional - for board backgrounds)
NEXT_UNSPLASH_ACCESS_KEY="your-unsplash-access-key"
NEXT_UNSPLASH_SECRET_KEY="your-unsplash-secret-key"
```

**Frontend** (`apps/web/.env.local`):

```env
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:8000

# Unsplash Integration (Optional)
NEXT_UNSPLASH_ACCESS_KEY="your-unsplash-access-key"
NEXT_UNSPLASH_SECRET_KEY="your-unsplash-secret-key"
```

### 4. Start Development Servers

```bash
# Start both frontend and backend in development mode
pnpm run dev

# Or start individually:
# Backend only
cd apps/server && pnpm run dev

# Frontend only
cd apps/web && pnpm run dev
```

The application will be available at:

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/api/health

## 📊 Database Schema Overview

The application follows a hierarchical structure where users authenticate and join workspaces, which contain boards, which have lists containing cards with comments and activities tracking all actions:

### User Authentication & Workspace Flow

**User** → **Login/Signup** → **Workspace** → **Boards** → **Lists** → **Cards** → **Comments/Assignees**

```
                              ┌─────────────────┐
                              │      User       │
                              ├─────────────────┤
                              │ id (UUID)       │
                              │ email (unique)  │
                              │ name            │
                              │ avatar          │
                              │ password        │
                              │ createdAt       │
                              └─────────────────┘
                                       │
                                       │ joins/belongs to
                                       ▼
                              ┌─────────────────┐
                              │   Workspace     │ ◄─── Top-level organization
                              ├─────────────────┤
                              │ id (UUID)       │
                              │ name            │
                              │ boards[]        │
                              │ createdAt       │
                              └─────────────────┘
                                       │
                                       │ contains
                                       ▼
                              ┌─────────────────┐
                              │     Board       │ ◄─── Project boards
                              ├─────────────────┤
                              │ id (UUID)       │
                              │ title           │
                              │ workspaceId     │
                              │ visibility      │
                              │ backgroundImage │
                              │ lists[]         │
                              │ members[]       │
                              │ activities[]    │
                              └─────────────────┘
                                       │
                                       │ contains
                                       ▼
                              ┌─────────────────┐
                              │      List       │ ◄─── Vertical columns
                              ├─────────────────┤
                              │ id (UUID)       │
                              │ title           │
                              │ boardId         │
                              │ cards[]         │
                              │ position        │
                              └─────────────────┘
                                       │
                                       │ contains
                                       ▼
                              ┌─────────────────┐
                              │      Card       │ ◄─── Individual tasks
                              ├─────────────────┤
                              │ id (UUID)       │
                              │ title           │
                              │ description     │
                              │ listId          │
                              │ dueDate         │
                              │ labels[]        │
                              │ position        │
                              │ comments[]      │
                              │ assignees[]     │
                              └─────────────────┘
                                    │      │
                        ┌───────────┘      └───────────┐
                        ▼                              ▼
              ┌─────────────────┐            ┌─────────────────┐
              │    Comment      │            │  CardAssignee   │
              ├─────────────────┤            ├─────────────────┤
              │ id (UUID)       │            │ id (UUID)       │
              │ text            │            │ cardId          │
              │ cardId          │            │ userId          │
              │ authorId        │            │ createdAt       │
              │ createdAt       │            └─────────────────┘
              └─────────────────┘


    ┌─────────────────┐                    ┌─────────────────┐
    │  BoardMember    │                    │    Activity     │ ◄─── Audit trail
    ├─────────────────┤                    ├─────────────────┤
    │ id (UUID)       │                    │ id (UUID)       │
    │ role (admin/    │                    │ type (action)   │
    │      member/    │                    │ data (JSON)     │
    │      viewer)    │                    │ boardId         │
    │ boardId         │                    │ createdAt       │
    │ userId          │                    └─────────────────┘
    │ createdAt       │                             ▲
    └─────────────────┘                             │
                                          tracks all actions:
                                          • board_created/updated
                                          • list_created/moved
                                          • card_created/moved/updated
                                          • comment_created/updated/deleted
                                          • member_invited/removed
```

### Core Entity Relationships

1. **User Authentication Flow**: Users sign up/login to access the platform
2. **Workspace Level**: Top-level organizational container where users collaborate
3. **Board Level**: Project boards within workspaces with member permissions
4. **List Level**: Vertical columns organizing cards within boards
5. **Card Level**: Individual tasks with rich metadata, comments, and assignees
6. **Activity Tracking**: Complete audit trail of all actions across boards, lists, cards, and comments

### Key Tables

- **Users**: Authentication and user profiles
- **Workspaces**: Top-level organization containers
- **Boards**: Project boards within workspaces
- **BoardMembers**: User permissions and roles per board
- **Lists**: Vertical columns containing cards
- **Cards**: Individual tasks with rich metadata
- **CardAssignees**: Task assignments to users
- **Comments**: Real-time discussions on cards
- **Activities**: Complete audit trail for all board actions

## 🔧 Development Commands

### Monorepo Commands (from root)

```bash
pnpm run dev         # Start all development servers
pnpm run build       # Build all packages
pnpm run lint        # Lint all packages
pnpm run format      # Format code with Prettier
```

### Backend Commands (from apps/server)

```bash
pnpm run dev         # Start development server with hot reload
pnpm run build       # Build TypeScript to JavaScript
pnpm run start       # Start production server
pnpm run db:migrate  # Run database migrations
pnpm run db:generate # Generate Prisma client
pnpm run db:seed     # Seed database with sample data
pnpm run db:studio   # Open Prisma Studio GUI
pnpm run db:reset    # Reset database and re-seed
```

### Frontend Commands (from apps/web)

```bash
pnpm run dev         # Start Next.js development server
pnpm run build       # Build production application
pnpm run start       # Start production server
pnpm run lint        # Run ESLint
pnpm run typecheck   # Check TypeScript types
```

## 🌟 Key Features

- **🎯 Real-time Collaboration**: Live updates via Server-Sent Events
- **🖱️ Drag & Drop**: Intuitive card and list management
- **💬 Live Comments**: Real-time discussions on cards
- **🎨 Custom Backgrounds**: Unsplash integration for board themes
- **👥 Team Management**: User roles and permissions
- **📱 Responsive Design**: Mobile-first responsive interface
- **🔐 Secure Authentication**: JWT-based authentication system
- **⚡ Optimistic Updates**: Instant UI feedback with rollback support
- **🎭 Activity Tracking**: Complete audit trail of all actions

## 🔌 API Endpoints

### Authentication

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### Workspaces & Boards

- `GET /api/workspaces` - List workspaces
- `GET /api/workspaces/:id/boards` - Get workspace boards
- `GET /api/boards/:id` - Get board with full data
- `POST /api/boards` - Create new board
- `PUT /api/boards/:id` - Update board

### Lists & Cards

- `GET /api/boards/:boardId/lists` - Get board lists
- `POST /api/lists` - Create new list
- `PUT /api/lists/:id` - Update list
- `POST /api/lists/:listId/cards` - Create card
- `PUT /api/cards/:id` - Update card
- `DELETE /api/cards/:id` - Delete card

### Comments (Real-time)

- `GET /api/cards/:cardId/comments` - Get card comments
- `POST /api/cards/:cardId/comments` - Add comment
- `PUT /api/comments/:id` - Update comment
- `DELETE /api/comments/:id` - Delete comment

### Real-time Events

- `GET /api/sse/board/:boardId` - Board SSE connection
- `GET /api/sse/workspace/:workspaceId` - Workspace SSE connection

## Tailwind

Tailwind is preconfigured. See `tailwind.config.ts` and `globals.css` for setup.

## Notes

- All build outputs and caches are ignored via [.gitignore](.gitignore).
- See each app/package for more specific documentation.
