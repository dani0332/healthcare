# KinCare

KinCare is a family care coordination platform for managing medications, appointments, documents, health logs, and care-circle collaboration in one place.

## Documentation

- [Health Schema Verification](docs/health-schema-verification.md)
- Product Requirements Document (stored externally as Word document)
- Business Plan (stored externally as Word document)

## Tech Stack

- Framework: Next.js 14 (App Router)
- Language: TypeScript
- Styling: Tailwind CSS
- Database & Auth: Supabase
- Cloud: Vercel
- AI: Anthropic Claude API
- Email: Resend
- Drug Database: OpenFDA API

## Getting Started

1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.local.example` to `.env.local`.
4. Add required environment variables to `.env.local`.
5. Start the development server:
   ```bash
   npm run dev
   ```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```text
kincare/
├─ app/                # Next.js App Router pages, layouts, server actions, and API routes
│  ├─ (auth)/          # Authentication routes (login, signup, MFA)
│  ├─ (protected)/     # Authenticated product experience (dashboard, meds, vitals, etc.)
│  ├─ actions/         # Server actions for data mutations and workflows
│  └─ api/             # Route handlers (AI chat, emergency endpoints, etc.)
├─ components/         # Reusable UI and feature components (forms, trackers, layout)
├─ lib/                # Shared utilities, integrations, Supabase clients, domain helpers
├─ public/             # Static assets
├─ docs/               # Internal project documentation and verification checklists
├─ next.config.ts      # Next.js configuration
└─ package.json        # Scripts, dependencies, and project metadata
```

### Where to start

#### 1) Adding a new feature page

- Create a route in `app/(protected)/<feature>/page.tsx` (server component by default).
- Build reusable UI in `components/<feature>/` and keep interactive parts in client components (`"use client"`).
- Add/update data mutations in `app/actions/<feature>.ts` and revalidate affected paths.
- Link the page from navigation (`components/layout/protected-shell.tsx` and `components/layout/mobile-nav.tsx`) if needed.

#### 2) Adding a new API route

- Create `route.ts` under `app/api/<endpoint>/` (or nested dynamic segments as needed).
- Validate auth/permissions first, then parse input and return typed JSON responses.
- Keep business logic in `lib/` helpers when possible to avoid route-level bloat.
- Test with local calls (browser/fetch/Postman) and confirm expected status codes and errors.

#### 3) Adding a new server action

- Add the action in `app/actions/<domain>.ts` with `"use server"` at the top.
- Fetch the current user via Supabase auth, enforce profile ownership/access checks, then write to DB.
- Return clear error payloads (or redirects where appropriate) and call `revalidatePath(...)` for impacted pages.
- Invoke the action from forms/components and handle pending/error UI with `useTransition`.
