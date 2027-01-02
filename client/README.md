# life tracker client

React + TypeScript, built with Vite. Use the Node version from `../.nvmrc`.

| Command | What it does |
|---------|--------------|
| `npm ci` | Installs the dependencies |
| `npm run dev` | Starts the app on http://localhost:5173 and sends `/api` requests to the server on http://localhost:3000 |
| `npm test` | Runs the tests once (Vitest and Testing Library) |
| `npm run lint` | Runs Oxlint |
| `npm run build` | Checks the types and builds into `dist/` |

- `src/App.tsx`: all routes
- `src/pages/`: one file per page
- `src/components/`: form building blocks
- `src/api/`: talking to the server
- `src/session/`: who is logged in, and where each role starts
