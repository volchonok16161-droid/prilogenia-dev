# Prilogenia Supabase Gateway — test only

This service is a fixed-destination HTTPS relay to the existing Supabase project.
It does not contain a service-role key and does not change Supabase data or policies.

## Environment
- `UPSTREAM_URL`: fixed Supabase project URL.
- `ALLOWED_ORIGINS`: comma-separated browser origins. Default: `https://volchonok16161-droid.github.io`.

## Safety boundaries
- Only Supabase API path families are forwarded.
- The upstream host is fixed by server configuration; this is not an arbitrary open proxy.
- Browser Origin is checked, but Origin checks are not authentication. Supabase RLS and user authentication remain the security boundary.
- Do not use this test gateway as the production endpoint until connectivity, security, and load tests pass.

## Health check
`GET /healthz` returns a small JSON status response.
