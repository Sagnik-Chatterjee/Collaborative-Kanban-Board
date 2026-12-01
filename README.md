# Collaborative Kanban Board

A real-time collaborative Kanban board built with **React + TypeScript + Vite** (`client/`) and **Node.js (ES Modules) + Express + MongoDB** (`server/`), featuring drag-and-drop across and within columns, combined URL-persisted search/filters, optimistic UI updates with rollback, and Server-Sent Events (SSE) for conflict-safe real-time collaboration.

---

## Tech Stack

- **Frontend (`client/`)**: React 19, TypeScript, Vite, `@dnd-kit/core`, `@dnd-kit/sortable`
- **Backend (`server/`)**: Node.js (ESM `"type": "module"`), Express, Mongoose (`mongodb`), `cors`, `dotenv`
- **Real-time transport**: Server-Sent Events (`GET /api/events` + browser `EventSource`)
- **Database**: MongoDB

---

## File Structure

```text
Hoichoi_Project/
├── README.md
├── server/
│   ├── .env                          # Backend runtime config (ignored by git)
│   ├── .gitignore
│   ├── package.json                  # "type": "module"
│   └── src/
│       ├── app.js                    # Express app, CORS, JSON middleware, /health, /api
│       ├── constants.js              # COLUMNS, PRIORITIES, POSITION_STEP, MIN_POSITION_GAP
│       ├── index.js                  # Connects MongoDB, seeds initial tasks, starts HTTP server
│       ├── db/
│       │   ├── connection.js         # Mongoose connection helper
│       │   └── seed.js               # Seeds 6 initial tasks when collection is empty
│       ├── events/
│       │   └── sseHub.js             # SSE connection registry, 25s heartbeats, event broadcaster
│       ├── middleware/
│       │   └── failureMiddleware.js  # Configurable FAILURE_RATE / X-Simulate-Failure 503 injection
│       ├── models/
│       │   └── Task.js               # Mongoose TaskSchema (UUID id, compound index, clean toJSON)
│       └── routes/
│           └── boardRoutes.js        # REST + SSE endpoints & column position rebalancing
└── client/
    ├── .env                          # Frontend runtime config (ignored by git)
    ├── .gitignore
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts                # Vite config & /api dev proxy
    └── src/
        ├── App.tsx                   # Top-level board, toolbar, drawer modal, and toast wiring
        ├── index.css                 # Layout, board, card, drawer, and toast styles
        ├── main.tsx                  # React entry point
        ├── vite-env.d.ts             # Vite ImportMetaEnv typing for VITE_API_URL
        ├── api/
        │   └── kanbanApi.ts          # Fetch wrapper, CLIENT_ID header, buildApiUrl()
        ├── components/
        │   ├── ErrorToast.tsx        # Dismissible rollback/error toast stack
        │   ├── KanbanBoard.tsx       # @dnd-kit DndContext, collision handling, position math
        │   ├── KanbanColumn.tsx      # Droppable column tray + SortableContext
        │   ├── TaskCard.tsx          # Sortable task card (priority, assignee, updated time)
        │   ├── TaskDetailModal.tsx   # Slide-over drawer for create/edit/delete & conflict banner
        │   └── Toolbar.tsx           # Live badge, search, priority/assignee filters, + New Task
        ├── hooks/
        │   ├── useBoardFilters.ts    # Combined search/priority/assignee filtering + URL query sync
        │   └── useKanbanBoard.ts     # Board state, optimistic updates, rollback, SSE reconciliation
        └── types/
            └── kanban.ts             # Task, ColumnStatus, Priority, and SSE event types
```

---

## How to Install and Run

### Prerequisites
- **Node.js** (v18+ or v22+) and **npm**
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection string)

### 1. Backend Setup (`server/`)

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/kanban_board
FAILURE_RATE=0
```

- Set `FAILURE_RATE=0.2` (for example) to simulate intermittent `503` errors on `POST`, `PATCH`, and `DELETE` requests when testing optimistic rollback.

Start the backend:

```bash
npm run dev
# or for production:
npm start
```

The backend listens on `http://localhost:4000` and seeds 6 starter tasks on first launch if the `tasks` collection is empty.

### 2. Frontend Setup (`client/`)

Open a second terminal:

```bash
cd client
npm install
```

Create `client/.env`:

```env
VITE_API_URL=http://localhost:4000
```

- When deploying frontend and backend separately, set `VITE_API_URL` in your frontend host's environment variables to your deployed backend base URL (without a trailing slash or `/api`).
- If `VITE_API_URL` is left empty in local dev, requests fall back to `/api/...` via the Vite proxy in `client/vite.config.ts`.

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:5173/` in multiple browser tabs to test real-time collaboration.

To create a production build of the frontend:

```bash
cd client
npm run build
```

---

## API Routes & Events

| Method & Path | Description |
| --- | --- |
| `GET /health` | Health check (`{ status: "ok" }`) |
| `GET /api/board` | Returns `{ columns: ["Backlog", "Todo", "In Progress", "Done"], tasks }` sorted by `position ASC` |
| `POST /api/tasks` | Validates fields, assigns `crypto.randomUUID()` `id`, appends at `max(position) + 1000`, saves to MongoDB, emits `task:created` |
| `PATCH /api/tasks/:id` | Updates any subset of `title`, `description`, `priority`, `assignee`, `status`, `position` and refreshes `updatedAt`; rebalances column via `bulkWrite` if adjacent positions become closer than `1e-5`; emits `task:updated` (and `column:rebalanced` if triggered) |
| `DELETE /api/tasks/:id` | Deletes task by `id` (`404` if missing) and emits `task:deleted` |
| `GET /api/events` | Opens an SSE stream sending `connected`, `task:created`, `task:updated`, `task:deleted`, and `column:rebalanced` events, plus `: keepalive` heartbeats every 25s |

All mutating routes pass through `failureMiddleware`, which returns `503 Service Unavailable` stochastically when `FAILURE_RATE > 0` or deterministically when the `X-Simulate-Failure: true` header is sent.

---

## What Is Complete & What Is Not

### Completed
- **Board & Task CRUD**: Four ordered columns (`Backlog`, `Todo`, `In Progress`, `Done`), creating, editing, and deleting tasks backed by MongoDB.
- **Drag and Drop**: Moving cards across columns and reordering cards within columns via `@dnd-kit`, computing fractional midpoint positions against the unfiltered column order and persisting `status` + `position` through `PATCH /api/tasks/:id`.
- **Combined Search & Filters + URL State**: Case-insensitive title search (`q`), `priority` filter, and dynamic `assignee` filter (including `Unassigned`) all work together and stay synced with URL query parameters (`window.history.replaceState` + `popstate`), restoring on page refresh.
- **Task Detail Drawer**: Click any card to view/edit `title`, `description`, `priority`, `assignee`, `status`, or delete with two-step confirmation.
- **Optimistic Updates & Rollback**: Immediate UI updates for create, edit, drag, and delete, with automatic rollback and toast error notification on API failure.
- **Real-Time Collaboration (SSE)**: Instant multi-client updates without page reloads, plus automatic board re-sync when `EventSource` reconnects.

### Not Included / Limitations
- **Authentication / Permissions**: No user login or per-user access control; all connected users share the same board.
- **Multi-Tab Automated Browser E2E**: Single-tab UI rendering, URL filter restoration, and CRUD were verified in a browser; simultaneous two-tab SSE and pointer drag interactions rely on manual multi-tab testing.
- **Filtering During Drag**: Position calculation uses the full unfiltered column list so hidden tasks aren't corrupted, meaning a dragged card cannot be placed explicitly between two specific hidden tasks while filtered.

---

## How Optimistic Updates and Rollback Work

Managed in `client/src/hooks/useKanbanBoard.ts`:

1. **Authoritative Server Cache (`serverTasksRef`)**: Keeps a `Map<string, Task>` of the last known server-confirmed state from `GET /api/board`, successful mutation responses, and settled SSE events.
2. **In-Flight Tracking (`pendingCountRef` & `latestOpRef`)**: Every `createTask`, `updateTask` (including drag-and-drop moves), or `deleteTask` generates a unique `opId`, increments the per-task pending count, records `latestOpRef.set(taskId, opId)`, and immediately updates React `tasks` state.
3. **Success Path**:
   - On `POST /api/tasks`, the temporary `temp-<uuid>` task is replaced with the saved server task.
   - On `PATCH /api/tasks/:id`, `serverTasksRef` is updated and React state is reconciled only if `latestOpRef.get(id) === opId` (preventing an older HTTP response from overwriting a newer local drag/edit made while the first request was still in flight).
4. **Failure & Rollback Path**:
   - If the API returns an error (such as `503`), the pending count is decremented.
   - Once no newer local mutation for that task is in flight (`latestOpRef.get(id) === opId && remaining === 0`), `settleWithDeferredOrServer(id)` restores the task from `serverTasksRef` (or removes it if it was an optimistic create) and pushes an error message to `ErrorToast`.

---

## How Real-Time Events Avoid Overwriting Local Changes

Handled across `server/src/events/sseHub.js`, `client/src/api/kanbanApi.ts`, `client/src/hooks/useKanbanBoard.ts`, and `client/src/components/TaskDetailModal.tsx`:

1. **Origin Filtering (`X-Client-Id` / `originClientId`)**:
   - Each browser tab generates a unique `CLIENT_ID` (`crypto.randomUUID()`) and sends it in the `X-Client-Id` header on mutations.
   - The backend attaches `originClientId` to each SSE broadcast so the originating tab skips its own echoed `task:created`, `task:updated`, and `task:deleted` events.
2. **Deferring Remote Updates During In-Flight Mutations**:
   - When a remote SSE event arrives for a task with `pendingCountRef.get(taskId) > 0`, `useKanbanBoard` updates `serverTasksRef` for reference but buffers the event in `deferredSseRef` instead of overwriting the user's immediate optimistic UI state.
   - When the local mutation finishes:
     - If the local mutation **succeeded**, the deferred SSE update is only applied if its `updatedAt` timestamp is strictly newer than the server response of our own mutation (or if the task was deleted remotely).
     - If the local mutation **failed**, rollback restores the buffered remote state rather than stale pre-edit data.
   - On `EventSource` reconnection (`connected` after disconnect), `loadBoard(false)` refreshes `serverTasksRef` while `syncFromServerMap()` preserves any tasks still having `pendingCountRef > 0`.
3. **Protecting Unsaved Edits in the Detail Drawer (`TaskDetailModal.tsx`)**:
   - The drawer tracks `isDirty` and `baseUpdatedAt` independently of the background board state.
   - If another user updates the currently open task:
     - When `!isDirty`, the form smoothly syncs to the latest remote version.
     - When `isDirty`, local form inputs are **not** overwritten; instead, a non-destructive conflict banner appears with a **Load latest** option so the user can choose whether to discard their draft or keep editing and save.
   - If another user deletes the open task, a warning banner informs the user rather than silently closing their modal.

---

## Coding Agent Used

Developed with assistance from **Antigravity** (powered by Gemini), which helped accelerate implementation, streamline iteration across the backend and frontend, and make coding the project much easier and faster.
