# RestaurantOS

QR-based restaurant ordering and operations system built with React, TypeScript, Vite, Redux Toolkit + RTK Query, Express, Prisma and PostgreSQL.

## Features

- Admin dashboard for menu, orders, inventory, staff and reporting.
- Menu categories, descriptions, image URLs, prices and availability.
- Restaurant table management with a unique QR ordering link per table.
- Customer-facing responsive menu, category filters, cart and order submission.
- Server-side order totals and menu availability validation.
- Payment records, Midtrans Snap checkout integration and signed webhook verification.
- Manual cash payment confirmation for authorized managers.
- Customer reviews restricted to paid orders.
- Sales summary and best-selling menu report.

## Stack

- Frontend: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Redux Toolkit + RTK Query, Recharts.
- Backend: Node.js, Express, Prisma, PostgreSQL, JWT, bcrypt, Zod.
- Quality: ESLint, Vitest, Playwright and GitHub Actions CI.

## Local setup

1. Install frontend dependencies: `npm install`.
2. Install API dependencies: `npm --prefix server install`.
3. Copy `server/.env.example` to `server/.env` and configure PostgreSQL and a strong JWT secret.
4. Generate Prisma client: `npm --prefix server run prisma:generate`.
5. Apply the Prisma schema to your development database. For a new local database, run `npm --prefix server run prisma:migrate -- --name init`. If the existing database already has the original tables but no migration history, back it up and use `npm --prefix server exec prisma db push` for local development instead of resetting data.
6. Seed demo records: `npm --prefix server run prisma:seed`.
7. Start both apps: `npm run dev:full`.

Frontend: http://localhost:5173 · API health: http://localhost:4000/api/health

Demo account after seeding: `admin@restaurantos.local` / `ChangeMe123!`. Change these outside local development.

## QR ordering

1. Sign in to the admin dashboard.
2. Open **Tables**, create a table, and open its QR code.
3. Print the QR code or open the generated ordering URL on a phone.
4. Customers can browse available menu items, add items to the cart and submit an order.
5. New customer orders appear in the admin **Orders** page.

The QR image is rendered through a QR image service using the table's public ordering URL. For production, use a trusted QR generation package or generate/store QR assets on your own infrastructure.

## Payments

Set these optional values in `server/.env` to enable Midtrans Snap:

- `MIDTRANS_SERVER_KEY`: Midtrans server key (keep it private).
- `MIDTRANS_IS_PRODUCTION=false`: use the sandbox endpoint; set true only after production approval.
- `PAYMENT_FINISH_URL`: optional customer redirect URL after checkout.

Configure the Midtrans payment notification URL to `https://YOUR_API_HOST/api/payments/midtrans/webhook`. Payment state is updated only after the webhook signature is verified. Do not treat a browser redirect as proof of payment.

Without a Midtrans server key, the app stores a pending payment record and clearly reports that gateway checkout is not configured. This is a development placeholder, not a live QRIS payment.

## API

- Auth: `POST /api/auth/register`, `POST /api/auth/login`.
- Admin: `GET /api/dashboard`, `GET /api/orders`, CRUD `/api/menu`, `/api/inventory`, staff and table endpoints.
- Public: `GET /api/public/menu`, `GET /api/public/tables/:token`, `POST /api/public/orders`.
- Payments: `POST /api/orders/:id/payment`, `POST /api/payments/midtrans/webhook`.
- Reviews: `POST /api/orders/:id/review`.
- Reports: `GET /api/reports/summary`.

Protected routes require `Authorization: Bearer <token>`.

Set `VITE_API_URL` to override the API base URL. Never commit `.env` files. Email verification, password reset, production image storage and email delivery require external provider configuration and are not enabled by default.
