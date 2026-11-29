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
