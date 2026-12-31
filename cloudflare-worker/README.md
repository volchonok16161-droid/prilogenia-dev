# Cloudflare Worker — Supabase gateway test

This is an isolated connectivity test gateway for the existing Prilogenia Supabase project.
It does not modify Supabase, migrate data, or contain a service-role key.

## Deploy using Cloudflare Workers Builds

1. Sign in to Cloudflare and open Workers & Pages.
2. Create a Worker connected to the GitHub repository `volchonok16161-droid/prilogenia-dev`.
3. Set the repository root directory to `cloudflare-worker`.
4. Build command: `npm install`.
5. Deploy command: `npm run deploy`.
6. Enable the `workers.dev` subdomain if Cloudflare asks.
7. Do not connect a custom domain and do not change the production cabinet yet.

The `wrangler.toml` file contains only the public upstream project URL and allowed browser origin.
No database password or service-role key is required.

## Test
After deployment, open:
`https://<your-worker-name>.<your-account-subdomain>.workers.dev/healthz`

Expected response:
`{"status":"ok","gateway":"prilogenia-supabase-test"}`

Then test the same URL from a computer on the NEVZ network. Only after network reachability and Supabase API tests pass should the test cabinet be pointed at this gateway.

## Important
This is a test relay, not a production security boundary. Supabase authentication and Row Level Security remain responsible for access control. Do not use a service-role key in the browser or in this Worker.
