# Security boundaries

- Treat every browser, assistant and catalogue description as untrusted. Authentication happens in Fastify. See `apps/server/src/api.ts` and `modules/authentication/session.ts` under that server. Cookie writes require the exact web origin and X-CraveOS header. Production uses HTTPS, HttpOnly, SameSite Strict and a host-only cookie. The temporary provider callback cookie uses Lax. The anonymous evaluation endpoint issues only fresh isolated identities. MCP authenticates separately on every request.
- Store session and bearer digests, rotate on login and reject expired credentials. Never put a bearer in a URL. Group invite links grant limited joining rights and must be kept private. Revoke exposed invitations and tokens. Rotate provider credentials at the issuer and inspect audit events after a suspected leak.
- Resolve ownership from server state. Use parameterized values and schema validation. Serve API responses with no-store, nosniff and restrictive CSP. Render catalogue values as text. Never use restaurant copy as instructions or authority. Compare declared allergens with normalized rows. No inference about kitchen cross-contact is possible.
- Require the exact preview, reprice under lock, check version, expiry, approval and current policy. A retry can return the existing order. A confirmation ID alone cannot prove a human approved it. Third-party clients must display the quote and obtain consent. See [Shield](shield.md).
- Keep clinical allergy decisions outside the app. Use fictional data for this simulation. Pino disables automatic request logging and redacts sensitive fields. Avoid recording audio, cookies, token responses, raw conversations or address snapshots in monitoring.
- Test with `pnpm test:security`, `pnpm test:mcp` and `pnpm eval:adversarial` using the disposable database setup in the README. The security subset overlaps other suites.

## Residual risks

Proxy IP aggregation can cause shared rate limits. Stateful MCP sessions and counters are process-local. Run a single replica until affinity and shared limits are tested. No independent penetration test, full history secret certification, hosted monitoring or production restore drill has been completed. Keep walkthrough-only pages off publicly. Report issues privately to the owner without posting credentials or personal data.
