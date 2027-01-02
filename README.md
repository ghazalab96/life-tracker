# life-tracker

## Local setup

You need Node.js (version in `.nvmrc`) and Docker.

1. Create your own `.env` in the repository root and change `DB_PASSWORD`:

   ```sh
   cp .env.example .env
   ```

2. Start PostgreSQL and Mailpit:

   ```sh
   docker compose up -d
   ```

3. Install the server, create the database tables and start it:

   ```sh
   cd server
   npm ci
   npm run migration:run
   npm run start:dev
   ```

   The API answers under <http://localhost:3000/api>. If a variable is missing
   in `.env`, the server stops and names it.

Mailpit catches every email the server sends in development. Read them at
<http://localhost:8025>.

## Database migrations

The server never changes the database schema on its own. Run these in
`server/`:

| Command | Use |
|---------|-----|
| `npm run migration:run` | Apply all new migrations; run it after pulling changes |
| `npm run migration:revert` | Undo the last migration |
| `npm run migration:generate -- src/database/migrations/<Name>` | Write a migration from changed entities; check it by hand |
| `npm run migration:create -- src/database/migrations/<Name>` | Write an empty migration |

## Login and limits

A login ends after 30 minutes without a request to the server. Each request
starts the 30 minutes again. After 7 days a login always ends.

Each IP address can send only a few of these requests per minute:

| Request | Limit per minute |
|---------|------------------|
| Log in | 10 |
| Register | 5 |
| Ask for a new verification link | 5 |
| Ask for a link to set a new password | 5 |

After that the server answers 429 for one minute. The header `Retry-After` has
the seconds to wait. The counters are in memory, so a restart clears them. IPv6
addresses of the same network (`/64`) share one counter.

**For the deployment:** behind a reverse proxy all people seem to have the IP
address of the proxy and share one limit. Set Express' `trust proxy` to the
real number of proxies. Never set it to `true`, because then anybody can invent
an address and avoid the limits.

## Server tests

Run these in `server/`:

- `npm test` runs the unit tests. They need no database.
- `npm run test:e2e` runs the e2e tests. They need the PostgreSQL from
  `docker compose up -d` and use their own database, `<DB_NAME>_test`
  (`life_tracker_test`). It is created and migrated automatically, so your
  development data is never touched.
