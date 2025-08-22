# Server Architecture

## Project Structure

```
src/
├── index.ts                 # Entry point - starts the server
├── app.ts                   # Express app configuration
├── config/
│   └── env.ts              # Environment configuration and validation
├── lib/
│   └── prisma.ts           # Database client configuration
├── middleware/
│   ├── index.ts            # Main middleware setup
│   └── error.ts            # Error handling middleware
├── controllers/
│   ├── health.controller.ts     # Health check endpoints
│   ├── workspace.controller.ts  # Workspace-related logic
│   ├── board.controller.ts      # Board-related logic
│   └── card.controller.ts       # Card-related logic
├── routes/
│   ├── index.ts            # Route configuration
│   ├── health.routes.ts    # Health check routes
│   ├── workspace.routes.ts # Workspace routes
│   ├── board.routes.ts     # Board routes
│   ├── card.routes.ts      # Card routes
│   └── list.routes.ts      # List routes
└── types/
    └── api.types.ts        # TypeScript type definitions
```

## Architecture Benefits

### 🏗️ **Separation of Concerns**

- **Controllers**: Handle business logic and data operations
- **Routes**: Define API endpoints and HTTP methods
- **Middleware**: Handle cross-cutting concerns (auth, logging, errors)
- **Config**: Centralized configuration management

### 🔧 **Maintainability**

- Each file has a single responsibility
- Easy to locate and modify specific functionality
- Clear dependencies between modules

### 🧪 **Testability**

- Controllers can be unit tested independently
- Routes can be tested separately from business logic
- Middleware can be tested in isolation

### 📈 **Scalability**

- Easy to add new routes and controllers
- Simple to extend functionality
- Clear patterns for new features

## Key Components

### **Database Client (lib/prisma.ts)**

- Centralized Prisma client configuration
- Connection management and graceful shutdown
- Environment-specific logging

### **Environment Config (config/env.ts)**

- Type-safe environment variable access
- Validation of required configuration
- Default values for optional settings

### **Middleware (middleware/)**

- **Security**: Helmet for security headers
- **CORS**: Cross-origin resource sharing
- **Parsing**: JSON and URL-encoded body parsing
- **Logging**: Request logging in development
- **Error Handling**: Centralized error management

### **Controllers (controllers/)**

- **Health Controller**: System health checks
- **Workspace Controller**: Workspace and board listing
- **Board Controller**: Individual board details
- **Card Controller**: Card operations and listing

### **Routes (routes/)**

- RESTful API endpoint definitions
- Parameter validation and routing
- HTTP method mappings

## API Endpoints

| Method | Endpoint                     | Controller | Description             |
| ------ | ---------------------------- | ---------- | ----------------------- |
| GET    | `/api/health`                | health     | Server health check     |
| GET    | `/api/workspaces`            | workspace  | List all workspaces     |
| GET    | `/api/workspaces/:id/boards` | workspace  | Get boards in workspace |
| GET    | `/api/boards/:id`            | board      | Get board details       |
| GET    | `/api/cards`                 | card       | List all cards          |
| POST   | `/api/lists/:id/cards`       | card       | Create new card         |

## Error Handling

### **Centralized Error Management**

- Prisma-specific error handling
- Validation error responses
- Development vs production error details
- Consistent error response format

### **HTTP Status Codes**

- `200`: Success
- `201`: Created
- `400`: Bad Request / Validation Error
- `404`: Not Found
- `500`: Internal Server Error

## Development Features

### **Hot Reload**

- Nodemon for automatic server restart
- TypeScript compilation on-the-fly
- Real-time code changes

### **Request Logging**

- Development-only request logging
- Timestamp and method/path tracking
- Error stack traces in development

### **Type Safety**

- Full TypeScript integration
- Prisma-generated types
- Custom API types and interfaces
