# GitHub-only architecture: implementation plan

## Goal
Move the application away from Supabase and use GitHub as the project platform, with GitHub Pages for the static client and GitHub Actions for trusted automation.

## Important security boundary
GitHub Pages is static hosting. GitHub Actions is a job runner, not a continuously available application API. A browser visitor cannot securely call privileged GitHub repository operations unless a trusted server-side identity flow authorizes that visitor. A token placed in HTML, JavaScript, local storage, a public JSON file, or a service-worker cache is exposed and must never be used.

This first phase deliberately does not replace authentication or data persistence, and does not create fake client-side admin/developer privileges. The existing Supabase-backed login remains the active production path until a secure replacement is designed and tested.

## Phases
1. **Baseline and safety (this change)**
   - Keep all work on main.
   - Add GitHub Actions validation for required files, JavaScript syntax, and obvious committed token/private-key patterns.
   - Preserve the current app, checklists, Supabase schema, and user data.
2. **Data export and migration design**
   - Inventory all Supabase tables, RPCs, storage buckets, policies, and auth flows.
   - Define an export format and tested backup/restore procedure before changing production data.
3. **GitHub-hosted trusted operations**
   - Decide how users are authenticated and authorized before any workflow can read/write private data.
   - Use least-privilege GitHub App credentials or another approved identity broker. Never expose a PAT or Actions secret to the browser.
   - Treat Actions as asynchronous jobs; define request IDs, status polling, idempotency, rate limits, audit records, and failure recovery.
4. **Role and data model**
   - Implement developer, OOGO admin, and center scopes in trusted code.
   - Enforce center isolation server-side; UI hiding is not authorization.
5. **Migration and cutover**
   - Import and verify historical checklist records and attachments.
   - Run old and new paths in read-only comparison before switching.
   - Keep a documented rollback path.

## Current status
- GitHub Pages remains the static frontend.
- GitHub Actions validates changes on pushes/PRs to main and supports manual runs.
- Supabase is not yet removed. The app's current authentication and data access still depend on it.
- No production data, credentials, or role policies were modified by this phase.

## Acceptance criteria before Supabase removal
- Users can sign in without shared passwords embedded in the client.
- Center users cannot read or modify another center's records, including by direct API calls.
- OOGO admin can manage all centers but cannot access developer-only controls.
- Developer retains full developer access.
- Checklist creation, editing, offline queueing, attachments, history, and synchronization survive migration.
- Backup, restore, audit, rate-limit, and recovery tests pass.
