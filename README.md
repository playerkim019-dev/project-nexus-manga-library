# PROJECT NEXUS

Static prototype for GitHub Pages. `index.html` is the reader site and `admin.html` is the local demo dashboard.

## Publish with GitHub Pages

1. Create a GitHub repository and upload `index.html`, `admin.html`, and `.nojekyll` from this folder to the repository root.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the `main` branch and `/ (root)`, then save.
5. Wait for the Pages deployment and open the URL shown in **Settings → Pages**.

Both pages must be served from that same Pages site for their browser storage to be shared. Browser storage is per device and browser; it does not synchronize across users or devices.

## Important prototype limits

This is a front-end prototype. The admin key is stored in browser storage and is not secure authentication. The catalog and uploaded images are stored in local browser storage, not in GitHub Pages or a cloud database. Uploading many or large chapter images can exceed browser storage limits. Chapter images are not connected to the reader. Do not use this prototype to manage private accounts or publish copyrighted manga pages without permission.

GitHub Pages only serves static files. A production admin panel with real access control, shared accounts, reliable image storage, and chapter-reader integration needs a backend such as Supabase or Firebase with server-enforced authorization and object storage.

## Supabase backend foundation

The `supabase/schema.sql` file defines a shared Postgres catalog, chapter and page metadata, site settings, reader profiles, saved manga, reading progress, and a media bucket. Row Level Security policies permit public reads only for published manga/chapters and restrict writes to users whose profile has the `admin` role. The `supabase/config.example.js` file shows where the browser-safe project URL and publishable/anon key go; never publish a service-role or `sb_secret` key.

To provision the backend:

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Create the first account using Supabase Auth, then promote it in SQL Editor by updating that account's row in `public.profiles` to `role = 'admin'`. Use the Auth user's UUID; never add an admin role from the public signup form.
4. Copy `supabase/config.example.js` to `supabase/config.js` and fill in the project's URL and browser-safe publishable/anon key.

The existing `index.html` and `admin.html` are still using their local browser-storage prototype. They do not yet read or write these Supabase tables. The schema is a backend foundation, not a completed live integration; connect a frontend adapter and replace the prototype admin-key flow before relying on shared data. User profiles and file uploads must be exercised with RLS enabled before real use.
