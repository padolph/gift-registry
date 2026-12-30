# Next.js Coding Standards (App Router)

## Architecture & Routing
* **App Router Exclusively:** Use the `src/app` directory. Do not use the legacy `pages` directory.
* **Component Default:** Treat all components as React Server Components by default.
* **Client Boundary:** Use `"use client"` only when necessary (state, effects, event handlers or browser APIs), and push it as far down the tree as possible.
* **Props Are Public:** Everything passed from a Server Component to a Client Component is sent to the browser. Pass only the fields the viewer may see, never a whole database row.

## Data Fetching & Mutations
* **One Doorway to the Data:** Server Components and actions read and write through `registry` from `@/lib/registry`. The linter blocks any other route to the database. Do not build internal REST routes just to feed the UI.
* **Mutations via Server Actions:** Use Server Actions for all mutations, in files that start with `"use server"`.
* **Every Action Defends Itself:** A Server Action can be called directly by anyone. Each one checks the session, the user's role and access to the event, and validates its input. `src/proxy.ts` is not an authorization layer.
* **Every Page Defends Itself:** Check access at the top of each page, before loading data. A layout that calls `notFound()` or `redirect()` does not protect the page inside it: Next.js still renders the page and sends its content in the response.
* **Titles Are Public:** Next.js sends a page's `metadata` even when the page refuses to load. Never put the name of a person, event or gift in a title or description.
* **Admin Pages and Actions:** Start with `requireAdminViewer()` instead, and make changes through `admin` from `@/lib/admin`, which checks the role again in the same transaction.
* **Who Is Signed In:** Start every protected page and action with `requireViewer()` from `@/lib/auth`, and pass the ID it returns to `registry`. Never take a user ID from a form or an address.
* **Route Handlers:** Next.js protects Server Actions from other sites, but not route handlers. A route that changes something must compare the `Origin` header with `siteOrigin()` first, as `src/app/api/backup` does.
* **Result Shape:** Actions return `{ success: true, ... }` or `{ success: false, error }`.

## Security Headers
* `src/proxy.ts` sets a Content Security Policy with a fresh nonce for each request, so pages render dynamically. Do not add `'unsafe-inline'` or `'unsafe-eval'` for scripts in production.
* The policy also blocks inline styles, so never use the `style` prop. Use Tailwind classes, `data-` attributes, or SVG attributes.

## Stability & Predictability
* **No Experimental Features:** Use only stable Next.js features.
* **Simple State:** Prefer URL search parameters and React state. Do not add a global state library.
* **Cache Invalidation:** Call `revalidatePath` after a mutation.
