# My Money Tracker — Frontend

React 18 + TypeScript + Vite + Tailwind CSS web application for **My Money Tracker**, a manual-entry personal finance workspace in **INR (₹)**.

> **Important Notes:**
> - **Single-user mode & localhost-only:** Opens directly to the Dashboard (`/`). Bind and run on `127.0.0.1:3000` only; do not expose to the public internet.
> - **Backend repository:** Requires the matching Spring Boot backend (`https://github.com/<your-username>/my-money-tracker-backend`) running at `http://127.0.0.1:8080`. Vite proxies `/api` requests to `http://127.0.0.1:8080`.

## Stack

- React 18, TypeScript, Vite
- Tailwind CSS (with persisted dark mode)
- React Router, TanStack Query, React Hook Form + Zod, Recharts, Lucide Icons
- Vitest + React Testing Library

## Prerequisites

- **Node.js 20+** and **npm**

## Commands

```powershell
# Install dependencies
npm install

# Start development server (http://127.0.0.1:3000, proxies /api -> http://127.0.0.1:8080)
npm run dev

# Run Vitest unit & component tests
npm test

# Type-check and build production bundle
npm run build
```
