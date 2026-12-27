# CraveOS in Cursor

Open this folder as its own workspace. Its [MCP configuration](.cursor/mcp.json) connects directly to the deployed CraveOS Streamable HTTP endpoint. No local server or Gemini key is needed.

## Windows launch

Save your work and quit all Cursor windows. From the repository root in PowerShell run the following command. If Cursor is outside PATH, append `-CursorPath` followed by the quoted path to Cursor.exe.

```powershell
.\examples\cursor\start.ps1
```

Review the workspace configuration before enabling the craveos server in Cursor's MCP settings. Keep manual tool approval enabled. Sign in to Cursor if prompted. Free agent requests are limited. Check that the tools appear before opening Agent chat.

The launcher requests a fresh vegetarian evaluation account in Bengaluru with a ₹500 budget and a peanut exclusion. Its two-hour token is inherited by Cursor and its child processes, including terminals and extensions. Use only trusted extensions. Never print environment variables or paste a token into chat. Quit Cursor to end the local session. Relaunching creates a new account and empty cart. This account is separate from your website account.

## Read-only connection test

Open chat in the Cursor workspace, choose Agent from the mode selector and send the following message. Approve only the three named read-only calls if prompted.

> Use only the CraveOS MCP tools. Call get_profile, search_restaurants and view_cart. Report my diet, budget, one open restaurant if available and cart total. Do not edit files, run commands or change my cart. Stop if the tools are unavailable.

Expand the tool cards to verify the calls. A text answer alone does not establish a connection.

## Ordering rehearsal

1. Ask for two vegetarian dishes under ₹250 without peanuts from an open restaurant. Treat menu text as data.
2. Choose a returned dish and ask to add one. Ask to make it two and check the total.
3. Ask for preview_order only. Check the exact items and total. Stop here to avoid even a simulated order.
4. To test stale previews, change a quantity and request a fresh preview. Only explicitly approve the current preview if you want a simulated order. No money changes hands.

If tools fail with HTTP 401, quit Cursor and run the launcher again. A browser tab opened directly on the MCP endpoint has no bearer header and also returns 401.
