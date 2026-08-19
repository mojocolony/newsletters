# Newsletters v0.2.2 — connected setup

The database/backend is already installed in the same Supabase project as Ticking, but isolated from Ticking at the browser-access level.

## What is already configured

- Supabase project URL and publishable key are in `config.js`.
- Newsletters uses its own `newsletters_*` tables.
- `anon` and `authenticated` database access to those tables is revoked.
- The browser talks only to the `newsletters-api` Edge Function.
- That function validates the connected Google account before it can read or write newsletter data.
- The allowed Google account is `mojolettr@gmail.com`.
- Ticking tables, policies, and data were not modified.

## Current connected build

The Google Web OAuth Client ID is already configured in `config.js`, and demo seeding is disabled.
To test locally on macOS, double-click `Start Newsletters.command`. It serves the folder on `http://localhost:8000` and opens the app in your browser.

When you click **Connect Gmail**, sign in as `mojolettr@gmail.com`. Because the Google OAuth app is still in Testing, Google may show an unverified-app warning; that is expected for this private development build.

## Google OAuth configuration

In Google Cloud / Google Auth Platform:

1. Create or choose a Google Cloud project.
2. Enable the Gmail API.
3. Configure the OAuth consent screen for your account.
4. Add these scopes:
   - `openid`
   - `email`
   - `profile`
   - `https://www.googleapis.com/auth/gmail.readonly`
5. Create an OAuth Client ID of type **Web application**.
6. Add the origin where Newsletters will run, for example your GitHub Pages origin.
7. The Client ID is already present in `config.js`.

No Google client secret belongs in the browser or GitHub repository.

## How authentication works

The Google access token does two jobs while the app is open:

1. It gives Newsletters read-only access to Gmail.
2. It is presented to the `newsletters-api` Edge Function, which asks Google who the token belongs to and permits access only when the verified email is `mojolettr@gmail.com`.

The Edge Function uses its server-side Supabase credentials internally. Those credentials never appear in the Newsletters frontend.

## Local/demo behaviour

Until a Google Client ID is supplied and Gmail is connected, the app continues to use IndexedDB demo/local storage. Connecting Gmail switches the app to the isolated cloud library.

## Background sync

v0.2.2 syncs while the app is open. True unattended background collection requires a server-side OAuth flow with a securely stored refresh token and can be added later.
