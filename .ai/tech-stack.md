# Tech Stack Guidelines

* **Runtime:** Node.js 24 LTS.
* **Frontend Framework:** Next.js 16 (App Router, using the `src/` directory) with React 19.
* **Language:** TypeScript 6 in strict mode.
* **Styling:** Tailwind CSS 4.
* **Database:** SQLite in WAL mode, one file on a Docker volume.
* **ORM:** Prisma **7** with the `better-sqlite3` driver adapter. Do not move to Prisma 8 until Better Auth lists support for it.
* **Migrations:** Prisma generates the SQL (`npm run db:migration -- name`) and the app applies it at startup through `src/lib/database/migrate.ts`. The Prisma command-line tool is a development dependency and is never in the production image.
* **Authentication:** Better Auth with its passkey plugin. Passkeys only, and only the addresses listed in `src/lib/auth/handler.ts` are open. Do not write custom session handling.
* **Encryption:** Backup files use the WebCrypto API built into Node (AES-256-GCM, with a PBKDF2-SHA-256 key), only in `src/lib/backup/encryptedFile.ts`. Never add a JavaScript crypto library or invent a scheme.
* **Validation:** Zod for all input that crosses a trust boundary.
* **Testing:** Jest and React Testing Library (with `user-event`), plus Playwright for browser tests and `@axe-core/playwright` for accessibility checks.
* **Deployment:** Docker Compose, with Caddy providing HTTPS. `docker-compose.tunnel.yml` is the alternative for a server at home, where Cloudflare Tunnel (`cloudflared`) provides HTTPS and no ports are open. There is no desktop app.

Do not add a library that is not listed here without the project owner's approval.
