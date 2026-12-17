# ExpenseFlow — Personal Finance and Budget Tracker

**ExpenseFlow** is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) web application for recording personal income and expenses, organizing transactions into default and custom categories, tracking monthly category budgets, and visualizing cash flow in real time.

> **Repository:** <https://github.com/Tejesh1110/expenseflow>  
> **Live Demo:** _No live hosted deployment is configured yet — run locally using the instructions below._

---

## Problem Statement

Individuals managing day-to-day finances often rely on fragmented spreadsheets or notes, making it difficult to answer basic questions: *How much did I spend this month? Which categories are over budget? What is my net cash flow?* ExpenseFlow solves this by combining fast transaction logging, category-level monthly budgets with over-budget warnings, and interactive monthly charts behind a secure JWT-authenticated API.

---

## Features

- **Authentication & Security:**
  - User registration with automatic default income & expense category seeding
  - Login with bcrypt password hashing (`bcryptjs`) and JWT session tokens
  - Protected frontend and backend routes with automatic logout/redirect on expired or invalid tokens
- **Financial Dashboard:**
  - Month selector (`YYYY-MM`) updating all totals, charts, budgets, and recent transactions consistently
  - KPI cards for Total Income, Total Expenses, Monthly Net Balance, All-Time Balance, and Budget Status
  - Monthly Income vs. Expenses bar chart (last 6 months) and Category-wise Expense donut chart (`Recharts`)
  - Accessible budget progress bars and recent transaction feed
- **Transactions Management:**
  - Create, edit, and delete income/expense transactions with confirmation dialogs
  - Fields: title, positive amount, type (`income` | `expense`), category, date, notes, and optional recurring flag
  - Server-side search (title/notes), filtering (type, category, date range), sorting (date/amount), and pagination
  - Strict ownership enforcement so users cannot view or modify another user's records
- **Categories Management:**
  - Pre-seeded income and expense categories on signup
  - Create, edit, and delete custom categories with color swatches and icons
  - Safe deletion: blocks deletion if transactions or budgets reference the category unless a replacement category of the same type is selected for reassignment
  - Per-category transaction counts and total volume statistics
- **Monthly Budgets:**
  - Create, edit, and delete monthly spending limits per expense category
  - Server-computed spent, remaining, utilization percentage, and over-budget warning indicators
  - Duplicate prevention for `(user, category, month)` enforced in both application logic and a unique MongoDB index
- **Profile & Account Management:**
  - Update display name and preferred currency (`USD`, `INR`, `EUR`, `GBP`)
  - Change password with current-password verification
  - Delete account with password confirmation and cascading removal of all transactions, categories, and budgets

---

## Technology Stack

- **Frontend:** React 18, React Router v6, Axios, Recharts, Lucide React, Vite
- **Backend:** Node.js, Express.js, Mongoose, Zod, bcryptjs, jsonwebtoken
- **Security & Middleware:** Helmet, CORS, `express-rate-limit`, Morgan
- **Database:** MongoDB (supports external MongoDB / Atlas URI or `mongodb-memory-server` when `USE_MEMORY_DB=true`)
- **Testing & Quality:** Vitest, Supertest, React Testing Library, jsdom, ESLint

---

## Architecture

ExpenseFlow follows a decoupled client–server monorepo architecture:

1. **React SPA (`client/`)** communicates with the Express REST API via a centralized Axios client (`src/api/client.js`) that attaches Bearer JWT headers and handles `401` session expiration globally.
2. **Express API (`server/`)** validates every payload with Zod (`src/utils/validation.js`), authenticates requests via `requireAuth` (`src/middleware/auth.js`), enforces document ownership (`assertOwnership`), executes business logic in modular controllers, and routes all failures through centralized error handling (`src/middleware/errorHandler.js`).
3. **MongoDB (`Mongoose`)** stores `User`, `Category`, `Transaction`, and `Budget` collections with compound indexes for fast user-scoped queries and uniqueness constraints.

---

## Folder Structure

```text
expenseflow/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── api/            # Axios instance & endpoint helpers
│   │   ├── components/     # Modals, alerts, badges, empty states
│   │   ├── context/        # AuthContext (JWT lifecycle & session expiry)
│   │   ├── layouts/        # Responsive AppLayout with sidebar & mobile drawer
│   │   ├── pages/          # Dashboard, Transactions, Categories, Budgets, Profile, Auth
│   │   ├── routes/         # ProtectedRoute & PublicOnlyRoute guards
│   │   ├── test/           # Vitest + React Testing Library specs
│   │   ├── utils/          # Currency/date formatters & icon registry
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/         # Environment & MongoDB connection management
│   │   ├── controllers/    # Auth, User, Category, Transaction, Budget, Dashboard
│   │   ├── middleware/     # JWT auth & centralized error handler
│   │   ├── models/         # Mongoose schemas & indexes
│   │   ├── routes/         # Express route definitions
│   │   ├── utils/          # ApiError, asyncHandler, defaults, Zod schemas
│   │   ├── app.js          # Express app factory
│   │   ├── seed.js         # Sample data seeder
│   │   └── server.js       # Server entrypoint & graceful shutdown
│   ├── tests/              # Vitest + Supertest API integration tests
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package.json
│   └── vitest.config.js
├── .gitignore
├── .vscode/extensions.json
├── screenshots/            # Application workflow screenshots
├── LICENSE
├── package.json
└── README.md
```

---

## API Overview

All protected routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Health check and database connection status |
| `GET` | `/api` | Public | API metadata and available resource prefixes |
| `POST` | `/api/auth/register` | Public | Register a new user and seed default categories |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user |
| `GET` | `/api/users/profile` | Protected | Fetch user profile |
| `PATCH` | `/api/users/profile` | Protected | Update name and display currency |
| `PATCH` | `/api/users/password` | Protected | Change account password |
| `DELETE` | `/api/users/account` | Protected | Delete account and cascade-delete user data |
| `GET` | `/api/categories` | Protected | List categories with transaction counts & totals (`?type=`) |
| `POST` | `/api/categories` | Protected | Create a custom category |
| `PATCH` | `/api/categories/:id` | Protected | Update category name, color, or icon |
| `DELETE` | `/api/categories/:id` | Protected | Delete category (blocks if in use unless `?reassignTo=` given) |
| `GET` | `/api/transactions` | Protected | List transactions with search, filters, sort, and pagination |
| `POST` | `/api/transactions` | Protected | Create an income or expense transaction |
| `GET` | `/api/transactions/:id` | Protected | Get single transaction by ID |
| `PATCH` | `/api/transactions/:id` | Protected | Update transaction fields |
| `DELETE` | `/api/transactions/:id` | Protected | Delete transaction |
| `GET` | `/api/budgets` | Protected | List budgets enriched with spent/remaining (`?month=YYYY-MM`) |
| `POST` | `/api/budgets` | Protected | Create monthly expense category budget |
| `PATCH` | `/api/budgets/:id` | Protected | Update budget limit, month, or category |
| `DELETE` | `/api/budgets/:id` | Protected | Delete budget |
| `GET` | `/api/dashboard/summary` | Protected | Monthly KPIs, recent transactions, and budget progress |
| `GET` | `/api/dashboard/monthly` | Protected | Multi-month income vs. expense time series |
| `GET` | `/api/dashboard/categories` | Protected | Category-wise spending breakdown for a month |

---

## Screenshots / Demonstration

Run `npm run dev`, then open `http://127.0.0.1:5173/`. For a populated demo, configure a persistent MongoDB URI and run `npm --prefix server run seed`; the in-memory database starts empty, so register a user and add transactions when using that option.

The screenshots below were captured in a clean browser session using synthetic demo data:

### Account Registration
![ExpenseFlow account registration screen](screenshots/registration.png)

### Financial Dashboard (KPIs & Overview)
![ExpenseFlow financial dashboard KPI summary](screenshots/dashboard.png)

### Dashboard Charts & Budget Progress
![ExpenseFlow monthly cash flow and category expense charts](screenshots/dashboard-charts.png)

### Transactions List & Filtering
![ExpenseFlow transactions management table and filters](screenshots/transactions.png)

### Monthly Budgets & Over-Budget Warnings
![ExpenseFlow monthly budgets and progress bars](screenshots/budgets.png)

---

## Prerequisites

- **Node.js** `>= 20` (verified on Node `v24.22.3`)
- **npm** `>= 10` (verified on npm `11.19.1`)
- **MongoDB** (local MongoDB Community Server, MongoDB Atlas URI, or `USE_MEMORY_DB=true` for zero-setup in-memory evaluation)

---

## MongoDB Setup Instructions

1. **Option A — Local MongoDB or MongoDB Atlas:**
   Set `MONGODB_URI` in `server/.env` to your local instance (`mongodb://127.0.0.1:27017/expenseflow`) or Atlas connection string.
2. **Option B — In-Memory MongoDB (no local `mongod` service required):**
   Set `USE_MEMORY_DB=true` in `server/.env` to run with `mongodb-memory-server` during development/evaluation (note: in-memory data resets when the server stops).

---

## Environment Variables

Create `.env` files from the provided examples (never commit `.env` files):

### `server/.env` (from `server/.env.example`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/expenseflow
USE_MEMORY_DB=false
JWT_SECRET=replace-with-a-strong-random-secret-at-least-32-chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://127.0.0.1:5173,http://localhost:5173
```

### `client/.env` (from `client/.env.example`)
```env
VITE_API_URL=http://127.0.0.1:5000/api
```

---

## Installation Instructions

```bash
# Install root, server, and client dependencies
npm install
npm --prefix server install
npm --prefix client install
```

Copy environment examples:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

---

## Development Commands

```bash
# Run both Express API (port 5000) and Vite React app (port 5173)
npm run dev

# Or run individually
npm run dev:server
npm run dev:client
```

---

## Test & Lint Commands

```bash
# Run complete test suite (backend + frontend)
npm test

# Run backend tests only
npm run test:server

# Run frontend tests only
npm run test:client

# Run ESLint across server and client
npm run lint
```

---

## Production Build Instructions

```bash
# Build optimized React production bundle into client/dist
npm run build

# Start Express production server (ensure NODE_ENV=production and JWT_SECRET are set)
npm start
```

---

## Seed / Demo Account Instructions

With MongoDB configured in `server/.env`:
```bash
npm --prefix server run seed
```
This creates a demo user with sample transactions and budgets:
- **Email:** `demo@expenseflow.local`
- **Password:** `DemoPass123!`

---

## AI Development Experience (Code0 VS Code Extension)

> **Outstanding before final submission:** Frigga Cloud Labs requires using the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) (`frigga.code0`, installed locally as CodeZero AI IDE) inside VS Code and documenting **3–5 real activities** personally performed and verified by the author. Because Code0 is an interactive VS Code editor extension without a standalone CLI, those 3–5 interactive VS Code tasks have not yet been executed and must be completed directly in VS Code before submitting.

### 3–5 Specific Code0 Activities

| # | Activity | Code0 Prompt / Objective | Code0 Assistance | Independent Verification | Outcome |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | _Pending in VS Code_ | _Run Code0 in VS Code (e.g. review `server/src/controllers/transactionController.js` edge cases)_ | _Record Code0's actual suggestion_ | _Record tests/checks independently run_ | _Record final change_ |
| 2 | _Pending in VS Code_ | _Run Code0 in VS Code (e.g. review `client/src/pages/DashboardPage.jsx` responsiveness/charts)_ | _Record Code0's actual suggestion_ | _Record tests/checks independently run_ | _Record final change_ |
| 3 | _Pending in VS Code_ | _Run Code0 in VS Code (e.g. add or refine a test case in `server/tests/` or `client/src/test/`)_ | _Record Code0's actual suggestion_ | _Record tests/checks independently run_ | _Record final change_ |

---

## Known Limitations

- **No live hosted deployment:** The application is verified locally (`127.0.0.1:5173` frontend + `127.0.0.1:5000` API) and is not currently deployed to an external cloud host.
- **Rollup WASM override for Windows Application Control:** Both `client/package.json` and `server/package.json` override `rollup` to `@rollup/wasm-node@4.71.1` because Windows Application Control blocked the unsigned native `@rollup/rollup-win32-x64-msvc` binary during local builds/tests.
- **Frontend bundle size warning:** Including `recharts` produces a ~718 kB single JS chunk in Vite (`vite build` chunk-size warning); route-based code splitting with `React.lazy` can reduce initial load size.
- **No automated recurring cron execution:** Transactions support an `isRecurring` flag for tracking and filtering, but automatic scheduled creation of future recurring transactions is not implemented.
- **JWT stateless logout:** Logging out removes the token client-side; server-side token blocklisting is not implemented (tokens expire according to `JWT_EXPIRES_IN`).
- **Outstanding submission items:** Complete and log 3–5 real `frigga.code0` activities inside VS Code above, and optionally deploy to a public host if a live demo URL is desired.

---

## Security Considerations

- Passwords are stored exclusively as salted `bcryptjs` hashes (`select: false` on `passwordHash`).
- JWT secrets are loaded from environment variables and required in `NODE_ENV=production`.
- Every protected endpoint enforces `requireAuth` and verifies resource ownership (`assertOwnership`) plus ObjectId validity (`assertValidObjectId`).
- Request bodies are validated via Zod schemas; search regex input is escaped (`escapeRegex`) to avoid regex injection/ReDoS.
- Security headers (`helmet`), restricted CORS origin (`CLIENT_URL`), JSON body size limits (`100kb`), and API/auth rate limiting (`express-rate-limit`) are configured.

---

## Future Improvements

- Automatic scheduled generation for `isRecurring` transactions
- CSV/PDF export for monthly statements
- Route-level code splitting for smaller production JS bundles
- Refresh token rotation / server-side token revocation
- Multi-currency conversion rates across transactions

---

## Author

- **Name:** Kanduri Tejesh
- **Assessment:** Software Developer Intern — Frigga Cloud Labs
