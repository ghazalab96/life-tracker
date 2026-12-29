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

## Server tests

Run these in `server/`:

- `npm test` runs the unit tests. They need no database.
- `npm run test:e2e` runs the e2e tests. They need the PostgreSQL from
  `docker compose up -d` and use their own database, `<DB_NAME>_test`
  (`life_tracker_test`). It is created and migrated automatically, so your
  development data is never touched.
