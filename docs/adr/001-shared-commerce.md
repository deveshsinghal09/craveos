# 001 | One commerce boundary

Accepted for Phase 1. Run one Fastify process with modules for each domain and one PostgreSQL source of truth. A local Genie call will use the same tool registration as an authenticated remote MCP session. REST handlers will invoke the same commerce services as those tools.

Sharing policy enforcement makes safety checks testable without a model and prevents divergent client behavior. It couples deployment and requires care with long-lived connections. Split only if measured resource contention warrants it.
