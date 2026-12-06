# FocusTime – Student Task Web App

- **Course:** SSE3308 – Web Application Development
- **Live site:** https://personal-task-manager-five-rust.vercel.app/
- **Repository:** https://github.com/AlieFleet/Personal-Task-Manager

A secure, serverless task management app. Students register, log in, and manage their own tasks. Task and profile writes run on trusted server functions, so the browser cannot bypass the business rules. Calendar schedules are stored per user in browser storage and can be exported as `.ics` files.

> **Note on tools:**This project uses **Supabase** instead (the free plan has no equivalent of the paid Cloud Functions requirement).

| Brief (Firebase) | This project (Supabase) |
|---|---|
| Firebase Authentication | Supabase Auth |
| Cloud Firestore | Supabase Postgres |
| Firestore Security Rules | Row Level Security (RLS) |
| Callable Cloud Functions | Supabase Edge Functions |
| React | React (Vite) |
| Firebase Hosting | Vercel |

## Features

- Register, login and logout
- Dashboard with task statistics, completion progress, scheduled-task summary, study tip, live clock and search
- My Tasks with All / Pending / Completed filters
- Add, edit, complete/incomplete and delete tasks; schedule tasks on the calendar
- Monthly calendar with scheduled-task highlights and `.ics` export
- Analytics: completion rate and tasks created in the last 7 days
- Profile: unique username and profile picture upload
- Responsive layout (sidebar on desktop, bottom bar on mobile)

## Architecture

```
React (Vite)  ──login──►  Supabase Auth  ──► verified user token
     │
     ├── READ tasks/profile ──► Postgres (protected by RLS: own rows only)
     │
     └── WRITE (create/edit/toggle/delete/profile)
              ──► Edge Function ──► checks token, validates input,
                                    checks ownership ──► Postgres / Storage
```

**How the three parts work together**

1. **Authentication** proves who the user is and gives the browser a signed token.
2. **The database** stores tasks. RLS lets a logged-in user read only rows where `user_id` equals their own ID. There are no insert/update/delete policies, so the browser cannot write directly.
3. **Edge Functions** receive the token, verify it with Supabase, validate the input, and check task ownership. Only then do they write, using a service role key that exists only inside Supabase and is never sent to the browser.

## Edge Functions

| Function | Purpose | Checks |
|---|---|---|
| `create-task` | Create a task | Login, title 1–100 characters |
| `toggle-task` | Mark complete/incomplete | Login, valid ID, ownership |
| `edit-task` | Change a task title | Login, valid ID, title 1–100, ownership |
| `delete-task` | Delete a task | Login, valid ID, ownership |
| `update-profile` | Set username and picture | Login, username 3–20 chars (unique), image PNG/JPG/WebP ≤ 2 MB |

The user ID is always taken from the verified token, never from the request body.

## Project structure

```
Personal-Task-Manager/
├── README.md
└── student-task-system/
    ├── src/
    │   ├── App.jsx            (Loading / Login / Dashboard)
    │   ├── supabase.js        (Supabase client)
    │   ├── index.css
    │   └── pages/
    │       ├── Login.jsx
    │       └── Dashboard.jsx
    └── supabase/
        ├── schema.sql         (tables, RLS, grants, storage bucket)
        └── functions/
            ├── create-task/index.ts
            ├── toggle-task/index.ts
            ├── edit-task/index.ts
            ├── delete-task/index.ts
            └── update-profile/index.ts
```

## Setup

### 1. Supabase

1. Create a free project at https://supabase.com and save the **Project URL** and the **anon/publishable key** (Project Settings → API).
2. Open **SQL Editor**, paste `student-task-system/supabase/schema.sql` and run it.
3. **Authentication → Providers → Email:** keep Email enabled. Turn off *Confirm email* for testing.
4. **Edge Functions → Deploy a new function → Via Editor.** Create the five functions listed above, pasting the code from `supabase/functions/<name>/index.ts`. If requests return `401 Invalid JWT`, turn off *Verify JWT* for the function (the code verifies the user itself).

### 2. Run locally

```bash
cd student-task-system
npm install
```

Create `student-task-system/.env`:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT-ID.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

```bash
npm run dev
```

Open http://localhost:5173. Restart the dev server after editing `.env`.

### 3. Deploy to Vercel

1. Push the repository to GitHub.
2. In Vercel: **Add New → Project**, import the repository.
3. Set **Root Directory** to `student-task-system` (framework: Vite).
4. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Deploy. Every push to `main` redeploys the same link.
6. In Supabase **Authentication → URL Configuration**, set the Site URL and Redirect URL to the Vercel link.

## Security design

- **RLS** is enabled on `tasks` and `profiles`; the only policy is "read own rows".
- **No client write access:** insert/update/delete are granted only to the server role.
- **Server-side validation** of every input in each Edge Function.
- **Ownership check** (`user_id` equals the verified user) before any update or delete.
- **Secrets:** the service role key and database password are never in the code or the frontend. `.env` is excluded through `.gitignore`.
- The anon key visible in the browser is public by design. It can only do what RLS allows.

## Testing

### Two-account isolation test (live site)

| Step | Expected result |
|---|---|
| Student A registers and adds tasks | Tasks appear on A's dashboard |
| Student B registers and logs in | B's list is empty |
| B searches for A's task titles | No results |
| B adds a task, A logs back in | A does not see B's task; A's tasks unchanged |

### Attack tests (PowerShell, using the anon key / Student B token)

| Attack | Expected | Result |
|---|---|---|
| Read tasks without login | Empty / denied | _fill in_ |
| Direct insert into `tasks` | Permission denied | _fill in_ |
| Call `delete-task` without login | 401 | _fill in_ |
| B reads A's task by ID | 0 rows | _fill in_ |
| B toggles A's task via function | "Task not found." | _fill in_ |
| B deletes A's task via function | "Task not found." | _fill in_ |
| B edits A's task directly | Permission denied | _fill in_ |

## Known limitations

- The task list reloads after each action instead of using a real-time listener.
- Calendar schedules are saved in the current browser and do not sync across devices; export `.ics` to import events into another calendar app.
- Email confirmation is disabled for testing, so any email address can register.
- Free-tier limits of Supabase and Vercel apply.
