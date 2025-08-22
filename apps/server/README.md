# Mini Trello Server

## Database Setup

This server uses PostgreSQL with Prisma ORM.

### Prerequisites

- PostgreSQL 17 running on localhost:5433
- Database name: `postgres`
- Username: `postgres`
- Password: `root`

### Environment Variables

The following environment variables are configured in `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/postgres?schema=public"
PORT=8000
NODE_ENV=development
```

### Database Scripts

```bash
# Run database migrations
npm run db:migrate

# Generate Prisma client
npm run db:generate

# Seed the database with sample data
npm run db:seed

# Open Prisma Studio (database GUI)
npm run db:studio

# Reset database and re-seed
npm run db:reset
```

### API Endpoints

- `GET /api/health` - Server health check
- `GET /api/workspaces` - Get all workspaces
- `GET /api/workspaces/:workspaceId/boards` - Get boards for a workspace
- `GET /api/boards/:boardId` - Get a specific board with all data
- `GET /api/cards` - Get all cards
- `POST /api/lists/:listId/cards` - Create a new card in a list

### Database Schema

The database includes the following models:

- **User** - User accounts
- **Workspace** - Workspaces containing boards
- **Board** - Trello-like boards
- **BoardMember** - Board membership and permissions
- **List** - Lists within boards (like Trello columns)
- **Card** - Cards within lists
- **Comment** - Comments on cards
- **Activity** - Activity logs for boards

### Getting Started

1. Make sure PostgreSQL is running on port 5433
2. Install dependencies: `pnpm install`
3. Run migrations: `npm run db:migrate`
4. Seed the database: `npm run db:seed`
5. Start the server: `npm run dev`

The server will be available at `http://localhost:8000`
