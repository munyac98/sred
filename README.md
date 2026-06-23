# Airtable Explorer

Connects to Airtable, pulls your bases, tables, tickets, and revision history into a local database, and shows them in a searchable table.

## Before you start

You need:
- Docker (with `docker compose`)
- The `.env` file with Airtable credentials (provided separately)

## Get it running

1. From the project folder, make sure `.env` is present (copy `.env.example` to `.env` and fill in the Airtable values if needed).
2. Run:
   ```
   docker compose up -d --build
   ```
3. Once it is up, open:
   ```
   http://localhost:4200
   ```

The app, database, and background workers all start together.

To stop it later:
```
docker compose down
```

## How to use it

- Click **Connect Airtable**. A new tab opens, approve access, then close that tab.
- Back on the app, you will see **Connected**.
- Click the **Sync** buttons (schema, revisions, users) to pull data.
- Use the **Entity** dropdown to switch between bases, tables, tickets, revisions, and users.
- Use **Search** to filter, and click any column header to sort or filter.

## Revision history (one extra manual step)

Revision history needs an Airtable login that has to happen in a real browser window, so it runs on your computer, not inside Docker:

1. In the terminal, run:
   ```
   node lib/getAuthCookie.js
   ```
2. A browser window opens. Log in to Airtable (including any 2 factor code).
3. Once you are logged in it saves automatically. Now the **revisions** sync will work.

## Good to know

- **Users sync will not return data on this account.** Airtable blocks it because the test account belongs to more than one organization and there is no admin access to pick one. The code is there, it just cannot run on this account. Everything else works.
- The table does not auto refresh after a sync. Switch the **Entity** dropdown or refresh the page to see new data.
- The login window for revision history can close early if 2 factor takes a while. If revisions fail, just run the cookie step again.
