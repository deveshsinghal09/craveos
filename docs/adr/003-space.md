# 003 Single-origin Space with persistent storage

Proposed for deployment. One Docker Space keeps browser requests same-origin and allows the MCP server and live streams to run in a long-lived process. A sleeping instance loses transport sessions but must retain orders. Require an external database and use the Neon driver for verified Neon hosts. This trades independent scaling for simpler session handling. Keep a single replica until shared limits, reconnect and proxy behavior are proven. See [deployment](../DEPLOYMENT.md).
