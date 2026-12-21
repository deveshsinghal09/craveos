# 002 | PostgreSQL ownership and token boundaries

Accepted in Phase 2. Versioned SQL migrations use the same pg pool as Drizzle. Handwritten SQL gives explicit control over composite foreign keys, money and geographic domains. The trade-off is manual maintenance of schema types. Run migrations in lexical order under a transaction advisory lock and reject changes to recorded digests.

Use Better Auth password hashing and verification with application-managed opaque sessions. Only a digest of each 256-bit random credential is stored. Session and bearer digests live in different tables. A web session cannot act as an MCP token. The additional application code gives direct control over revocation and evaluation cleanup, and requires explicit tests for each authorization boundary.

One transaction creates an evaluation identity without an email, password or session, along with its normalized preferences and two-hour bearer token. Repeated inputs deliberately create different owners. The read-only MCP tool receives identity from the request's verified bearer token. Profiles and addresses use the session exclusively. Reads constrain parent IDs by owner. Child records reference those parents. Database constraints supplement application checks. The application database role is trusted and row-level security is not enabled.

No usage rights for public redistribution were found in the organizer README. The importer verifies a pinned SHA-256 before decompressing in memory, checks every CSV field against JSON and never executes catalogue text. SQL receives values through parameters. The archive is ignored. Changes to the upstream archive require reinspection before updating the checksum.
