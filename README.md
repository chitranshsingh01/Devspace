# Devspace — Real-Time Collaborative Code Editor

**Devspace** is a real-time collaborative code editor: open it in two browsers, pick a username, and type — every keystroke appears live in the other window, with everyone currently online listed in the sidebar.

No accounts, no database, no setup beyond two commands. One shared room, one shared document, synced with CRDTs so concurrent edits merge instead of clobbering each other.

> **Stack:** React 19 + Vite + Tailwind CSS 4 + Monaco Editor · Express 5 + Socket.IO · **Yjs** (CRDT) via `y-socket.io` / `y-monaco`

---

## ✨ Features

| Feature | How it works |
|---|---|
| **Live shared editing** | Every keystroke is a Yjs update, broadcast over Socket.IO and merged into every other editor — no lock, no "last write wins" |
| **Join with a username** | A join screen asks for a username, stored in the URL as `?username=Alice` so a refresh keeps your name |
| **Who's online** | Yjs *awareness* broadcasts each user's name; the sidebar lists everyone currently connected |
| **Monaco editor** | The same editor that powers VS Code — syntax highlighting, `vs-dark` theme, JavaScript by default |
| **Health check** | `GET /health` returns `{"message":"ok","success":true}` for uptime checks |
| **Zero database** | The shared document lives in memory on the server — nothing to provision |

---

## 🖼️ Screenshots

Screenshots are taken from a real local run (backend on `:3000`, frontend on `:4173`).

### 1. Join screen — pick a username

![Devspace join screen — enter a username to join the shared room](https://raw.githubusercontent.com/chitranshsingh01/Devspace/main/docs/screenshots/01-join-screen.png)

### 2. Shared editor — two users, one document

![Devspace editor — Monaco editor with the online-users sidebar](https://raw.githubusercontent.com/chitranshsingh01/Devspace/main/docs/screenshots/02-editor.png)

### 3. Live collaboration — the same text in both windows

![Devspace live collaboration — text typed by Alice appears in Bob's editor](https://raw.githubusercontent.com/chitranshsingh01/Devspace/main/docs/screenshots/03-collaboration.png)

> Screenshots live in [`docs/screenshots/`](docs/screenshots/). If you re-run the app and the UI changes, re-capture them — see [Re-capturing screenshots](#re-capturing-screenshots).

---

## 🧱 Project structure

```text
Devspace/
├── README.md                  # this file
├── .gitignore
├── docs/
│   └── screenshots/           # screenshots used by this README
├── backend/                   # Node + Express + Socket.IO + Yjs server
│   ├── package.json           # express, socket.io, yjs, y-socket.io, y-monaco
│   ├── package-lock.json
│   └── server.js              # the whole server — 41 lines
└── frontend/                  # React 19 + Vite + Tailwind 4 + Monaco
    ├── package.json
    ├── vite.config.js         # @vitejs/plugin-react + @tailwindcss/vite
    ├── index.html             # mounts <div id="root">, title "frontend"
    ├── public/
    │   ├── favicon.svg
    │   └── icons.svg
    └── src/
        ├── main.jsx           # createRoot(<App />) in <StrictMode>
        └── App/
            ├── App.jsx        # the whole app — join screen + editor + presence
            └── App.css        # @import "tailwindcss"
```

Only two source files do any real work: `backend/server.js` and `frontend/src/App/App.jsx`. Everything else is config and scaffolding.

---

## 🔄 Architecture

```mermaid
flowchart LR
    subgraph Browsers
        A["Browser A — Alice\nMonaco Editor\nY.Doc (\"monaco\")"]
        B["Browser B — Bob\nMonaco Editor\nY.Doc (\"monaco\")"]
    end
    subgraph Server["Backend — Node :3000"]
        IO["Socket.IO server\nCORS: *"]
        YS["YSocketIO\n(in-memory Y.Doc)"]
        HTTP["Express\nGET / · GET /health"]
    end
    A <-->|Socket.IO: Yjs updates + awareness| IO
    B <-->|Socket.IO: Yjs updates + awareness| IO
    IO --- YS
```

### Data flow — what happens when Alice types a character

```mermaid
sequenceDiagram
    participant A as Alice's editor
    participant YA as Alice's Y.Doc
    participant S as Server (YSocketIO)
    participant YB as Bob's Y.Doc
    participant B as Bob's editor
    A->>YA: keystroke → MonacoBinding applies it to Y.Text("monaco")
    YA->>S: Yjs update sent over Socket.IO (room "monaco")
    S->>S: update merged into the server's in-memory Y.Doc
    S->>YB: update broadcast to every other client in the room
    YB->>B: MonacoBinding applies the update to Bob's editor model
    Note over A,B: Presence travels the same way via awareness:<br/>setLocalStateField("user", { userName }) → sidebar list
```

### Step by step

1. **Join** — `App.jsx` reads `?username=` from the URL. No username → a centred join screen (`bg-gray-900`) with a username input and a Join button. Submitting sets the username in state and pushes `?username=<name>` into the URL.
2. **Create the shared document** — `useMemo(() => new Y.Doc(), [])` creates one Yjs document per page load, and `ydoc.getText("monaco")` gets the shared text type. `"monaco"` is both the Yjs text name and the Socket.IO room name.
3. **Connect** — a `useEffect` on `userName` creates a `SocketIOProvider("http://localhost:3000", "monaco", ydoc, { autoConnect: true })`. This opens the Socket.IO connection and starts syncing Yjs updates with the server.
4. **Announce presence** — `provider.awareness.setLocalStateField("user", { userName })` broadcasts the name. An `awareness.on("change")` listener rebuilds the `Users` list from `provider.awareness.getStates()`, so the sidebar shows everyone online.
5. **Bind the editor** — when Monaco mounts, `handleMount` creates a `MonacoBinding(yText, editor.getModel(), new Set([editor]))`. From then on, Monaco edits flow into the Yjs document and remote Yjs updates flow back into Monaco — the same binding in both directions.
6. **Leave** — the effect cleanup calls `provider.disconnect()` when the username changes or the component unmounts.

---

## 🛠️ Tech stack

### Frontend (`frontend/`)

| Technology | Version | Role |
|---|---|---|
| React | 19.2 | UI — one `App` component holds all state |
| Vite | 8.3 | Dev server + production build (`npm run dev` / `npm run build`) |
| Tailwind CSS | 4.3 | Styling via `@tailwindcss/vite` (`App.css` is a single `@import`) |
| Monaco Editor | 0.52 (`@monaco-editor/react` 4.7) | The code editor (`vs-dark`, JavaScript, `//some comments` placeholder) |
| Yjs | 13.6 | CRDT document — concurrent edits merge without conflicts |
| y-monaco | 0.1.6 | Binds the Yjs text to the Monaco editor model |
| y-socket.io | 1.1.3 | Syncs the Yjs document over Socket.IO |

### Backend (`backend/`)

| Technology | Version | Role |
|---|---|---|
| Express | 5.2 | HTTP server — `GET /` and `GET /health` |
| Socket.IO | 4.8 | Real-time transport, CORS open (`origin: "*"`) |
| Yjs + y-socket.io | 13.6 / 1.1.3 | `YSocketIO(io)` holds the shared document in memory and relays updates |
| Node.js | 18+ | Runtime (developed/tested on Node 24) |

> **Note:** despite being a MERN-stack project in the author's portfolio, **Devspace itself uses no MongoDB** — there is no database, no model and no persistence layer. The document lives only in the server's memory and is lost on restart. See [Roadmap](#-roadmap).

---

## 🚀 Getting started

### Prerequisites

- **Node.js 18+** and npm (Node 24 used for the screenshots in this README)
- Two browser windows/tabs to see collaboration (or a friend on the same network — see the note on `localhost` below)

### 1. Clone

```bash
git clone https://github.com/chitranshsingh01/Devspace.git
cd Devspace
```

### 2. Start the backend (terminal 1)

```bash
cd backend
npm install
node server.js
# server is running on port 3000
```

Verify it:

```bash
curl http://localhost:3000/health
# {"message":"ok","success":true}
```

### 3. Start the frontend (terminal 2)

```bash
cd frontend
npm install
npm run dev
# ➜  Local:   http://localhost:5173/
```

### 4. Collaborate

1. Open `http://localhost:5173/` in **two** browser windows (or a normal + an incognito window).
2. Join one as `Alice`, the other as `Bob` — or open `http://localhost:5173/?username=Alice` directly.
3. Type in either editor. The text appears in the other window in real time, and both names show up in the **Users** sidebar.

### Production build

```bash
cd frontend
npm run build   # outputs to frontend/dist/
npm run preview # serves the build locally (default http://localhost:4173/)
```

### API

| Method | Endpoint | Response |
|---|---|---|
| `GET` | `/` | `{"message":"hello world","success":true}` |
| `GET` | `/health` | `{"message":"ok","success":true}` |

Everything else is Socket.IO — there is no REST API for documents or users.

---

## ⚠️ Known limitations (read before deploying)

These are real, in the code as it stands — not hypothetical:

- **Backend URL is hardcoded.** `App.jsx` connects to `"http://localhost:3000"` with no environment variable. Anyone opening a deployed frontend still tries to reach *their own* `localhost:3000`. For deployment, move it to `import.meta.env.VITE_BACKEND_URL` and set it per environment.
- **One room for everyone.** The room and the Yjs text are both hardcoded to `"monaco"`. Every user on the planet shares the same document. Rooms need a room id in the URL (e.g. `?room=xyz`) passed to `SocketIOProvider` and `getText`.
- **No persistence.** The server keeps the Y.Doc only in memory (`YSocketIO` with no persistence adapter). Restart the server and the document is gone.
- **No auth.** Anyone who can reach the server can join, edit and see the document. Socket.IO CORS is `origin: "*"`.
- **Monaco loads from a CDN at runtime.** `@monaco-editor/react` has no local loader config here, so it fetches the editor from `cdn.jsdelivr.net` on every page load — with no access to that CDN the editor stays on "Loading..." forever. Bundling Monaco locally would remove that dependency.
- **No language picker.** The editor is fixed to JavaScript (`defaultLanguage="javascript"`).
- **No cursor/selection sharing.** Awareness only carries the username — no coloured cursors or selections, and the sidebar shows names only.
- **Two small bugs worth fixing:**
  - `backend/server.js` has an unused, misleading `import { Socket } from "dgram"` (UDP sockets have nothing to do with this server).
  - `backend/package.json` has no `"type": "module"` and no `start` script — `server.js` uses ESM `import`, so Node 24 only runs it by re-parsing with a warning. Add `"type": "module"` and `"scripts": { "start": "node server.js" }`.
  - `App.jsx` registers `window.addEventListener("beforunload", …)` — misspelled, so the handler never fires (the cleanup removes `"beforeunload"`, which was never added). Presence may linger until the Socket.IO heartbeat times out.
- **Large bundle.** The production JS bundle is ~2.6 MB (691 kB gzip) — mostly Monaco. The build itself warns about it; lazy-loading the editor would help.

---

## 🗺️ Roadmap

- [ ] `VITE_BACKEND_URL` env var + deployed backend (Render / Railway / Fly.io)
- [ ] Rooms: `?room=<id>` — one Y.Doc per room
- [ ] Persistence: `y-leveldb` or MongoDB so documents survive restarts
- [ ] Language selector (JavaScript / Python / C++ / …) synced per room
- [ ] Shared cursors & selections via awareness (`user.color`, cursor state)
- [ ] Fix the three bugs listed above (`dgram` import, `"type": "module"` + `start` script, `beforeunload` typo)
- [ ] Basic auth / share links so a room isn't world-editable
- [ ] Lazy-load Monaco to cut the bundle size

---

## Re-capturing screenshots

Screenshots are real captures, not mockups. To redo them:

```bash
# terminal 1 — backend
cd backend && node server.js
# terminal 2 — frontend production build
cd frontend && npm run build && npm run preview -- --port 4173
# then screenshot http://localhost:4173/ (join screen),
# http://localhost:4173/?username=Alice (editor),
# and a second window as Bob typing, and save to docs/screenshots/
# as 01-join-screen.png, 02-editor.png, 03-collaboration.png
```

---

## 🤝 Contributing

Issues and pull requests are welcome. Please keep changes small and focused — one fix or feature per PR — and mention in the PR description how you tested it (backend `curl /health` + two browser windows is the minimum).

## 📄 License

No license file is included yet, so the code is **not** open-source licensed by default — all rights reserved to the author until a license is added. If you want to reuse it, ask first or open an issue requesting a license (MIT is the usual pick for a project like this).

---

*Built by [Chitransh Singh](https://github.com/chitranshsingh01) — B.Tech CSE (2023–2027), MERN full-stack developer. Also see his other project, Hire Path.*
