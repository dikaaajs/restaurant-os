# RestaurantOS

Single-restaurant operations dashboard built with React, TypeScript, Vite and an Express API.

## Stack
- Frontend: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Redux Toolkit + RTK Query, Recharts.
- Backend: Node.js, Express, Prisma, PostgreSQL, JWT, bcrypt, Zod.
- Quality: ESLint, Vitest and Playwright dependencies, GitHub Actions CI.

## Local setup
1. Install frontend dependencies: `npm install`.
2. Install API dependencies: `npm --prefix server install`.
3. Copy `server/.env.example` to `server/.env`; configure PostgreSQL and a strong JWT secret.
4. Generate Prisma client: `npm --prefix server run prisma:generate`.
5. Run migration: `npm --prefix server run prisma:migrate`.
6. Seed demo records: `npm --prefix server run prisma:seed`.
7. Start both apps: `npm run dev:full`.

Frontend: http://localhost:5173 · API health: http://localhost:4000/api/health

Demo account after seeding: `admin@restaurantos.local` / `ChangeMe123!`. Change these outside local development.

## API
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/dashboard`, `GET /api/orders`, `PATCH /api/orders/:id`
- CRUD endpoints: `/api/menu`, `/api/inventory`; staff list/create at `/api/staff`.
- Protected routes require `Authorization: Bearer <token>`.

Set `VITE_API_URL` to override the API base URL. Never commit .env files. Email verification, password reset and production email delivery require external provider configuration and are not enabled by default.
