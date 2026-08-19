# Newsletters v0.2.2

A personal newsletter reading app designed to turn selected Gmail newsletters into a calm reading library rather than another email inbox.

## What is working in this build

- Stable New / Unread / Queue / Favorites / Library views
- Category folders, including per-issue overrides and source-level folder changes
- Queue uses Lucide `list-clock`
- Favorites can sort by publication date or date starred
- Reader / Original / Links views
- Reader paging, scrolling, typography controls, and enlarged page-turn click/tap gutters
- Original HTML is isolated in its own scrolling iframe
- Global Links smart view with All / Saved tabs
- Save/unsave individual links without removing them from their source newsletter
- Provenance from each link back to its newsletter issue
- Recoverable Trash; deleting inside the app never deletes Gmail
- “Not a newsletter” action for wrongly imported messages
- Markdown, original HTML, and Print/PDF export
- Responsive UI with deliberately larger mobile interface text
- IndexedDB local storage, so the build is functional before cloud setup
- Supabase cloud adapter and SQL schema
- Real Gmail API discovery/import code using read-only OAuth
- Mozilla Readability extraction with a fallback cleaner
- Gmail inline `cid:` image resolution where possible
- PWA manifest and service-worker app-shell caching

## Important: local mode vs connected mode

`config.js` ships with blank credentials and `demoMode: true`. That makes the build safe to open immediately; sample content is stored in IndexedDB.

After Supabase and Google OAuth are configured, set the values in `config.js` and switch `demoMode` to `false`. The app then uses Supabase when signed in and Gmail for real newsletter discovery/sync.

## Files

- `index.html` — application shell
- `styles.css` — shared visual system and responsive layout
- `app.js` — interface and reading behavior
- `gmail.js` — Gmail discovery, parsing, import, and sync
- `storage.js` — IndexedDB + Supabase storage abstraction
- `sample-data.js` — local sample library only
- `config.js` — current environment configuration
- `config.example.js` — configuration template
- `supabase/schema.sql` — database tables, indexes, grants, and RLS policies
- `sw.js` — PWA app-shell cache
- `SETUP.md` — steps required to connect the real Gmail/Supabase backend

## GitHub Pages

The front end is static and can be hosted on GitHub Pages. The connected mode uses Supabase for authenticated cloud storage and Google's OAuth/Gmail APIs for importing newsletters.

Do not put a Google client secret or a Supabase secret/service-role key in this repository. The browser config uses only the Supabase publishable key and Google web client ID.
