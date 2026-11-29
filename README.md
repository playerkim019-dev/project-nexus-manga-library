# PROJECT NEXUS

GitHub Pages manga reader with a Supabase-backed catalog and administrator dashboard. The reader account and progress features still use browser-local demo storage; manga catalog and admin changes use the shared Supabase project.

## Publish with GitHub Pages

1. Create a GitHub repository and upload `index.html`, `admin.html`, and `.nojekyll` from this folder to the repository root.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the `main` branch and `/ (root)`, then save.
5. Wait for the Pages deployment and open the URL shown in **Settings → Pages**.

Both pages must be served from that same Pages site for their browser storage to be shared. Browser storage is per device and browser; it does not synchronize across users or devices.

## Important prototype limits

The reader sign-in, saved list, and reading progress are still browser-local demo features; they do not sync across devices and should only use test credentials. Manga catalog entries, covers, chapter pages, and homepage settings are stored in Supabase and shared across visitors. Upload only material you have permission to publish.

GitHub Pages only serves static files. A production admin panel with real access control, shared accounts, reliable image storage, and chapter-reader integration needs a backend such as Supabase or Firebase with server-enforced authorization and object storage.

## Shared Supabase backend

The live site is connected to the Supabase project `nexus-manga-library` (`https://cuqqkrqyqdbmkdgshwgb.supabase.co`). `index.html` reads published manga and homepage settings from Supabase; `admin.html` uses Supabase Auth and database-enforced administrator permissions to manage titles, chapters, covers, and chapter page files. Catalog and homepage changes are shared across visitors. The browser-safe publishable key is in `supabase/config.js`; never put a Supabase secret or service-role key in browser code.

The schema is in `supabase/schema.sql`. It was applied to the project. Row Level Security policies restrict edits and uploads to profiles with the `admin` role. Public pages can read published catalog records and media. Chapter images are uploaded to the `nexus-media` bucket and shown in the site reader.

### Set up the first administrator

1. In the `PROJECT NEXUS` Supabase organization, open the `nexus-manga-library` project at `https://supabase.com/dashboard/project/cuqqkrqyqdbmkdgshwgb/auth/users`.
2. Under **Authentication → Users**, invite an email address you control and complete the invitation to set your app sign-in password.
3. Copy that user's UUID from the Users table after the invite is accepted.
4. In **SQL Editor**, run `update public.profiles set role = 'admin' where id = 'PASTE-USER-UUID-HERE';`.
5. Open `https://playerkim019-dev.github.io/project-nexus-manga-library/admin.html` and sign in with that Supabase account.

Never promote users using a public signup form. Only the Supabase dashboard's SQL editor should be used for the initial administrator assignment. Uploaded chapter images are stored as public site media; upload only material you have permission to publish.
