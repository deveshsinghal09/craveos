import type { Pool } from "pg";
import { actor, cookieName, digest, secret } from "../authentication/session.js";
import { preview, place } from "../orders/service.js";
import { geniePreview, genieApproval, previewInput, orderView } from "@craveos/contracts";
import type { Settings } from "../policies/commerce.js";
import type { Route } from "../../commerce.js";
// Browser-only routes. Never register the proof or the approval action in model tools.
export function approvalRoutes(pool: Pool, secure: boolean, settings: Settings): Route[] {
  return [
    {
      method: "POST",
      path: "/api/genie/preview",
      summary: "Prepare a session-bound review for the trusted checkout screen",
      body: previewInput,
      response: geniePreview,
      run: async (req) => {
        const user = await actor(pool, req, secure);
        const approvalKey = secret();
        const result = await preview(pool, user, settings, previewInput.parse(req.body), {
          channel: "genie",
          proof: digest(req.cookies[cookieName(secure)] + ":" + approvalKey),
        });
        return { ...result, approvalKey };
      },
    },
    {
      method: "POST",
      path: "/api/genie/approve",
      summary: "Approve the displayed order in this browser session",
      body: genieApproval,
      response: orderView,
      run: async (req) => {
        const user = await actor(pool, req, secure);
        const { approvalKey, ...approval } = genieApproval.parse(req.body);
        return place(pool, user, settings, approval, {
          channel: "genie",
          proof: digest(req.cookies[cookieName(secure)] + ":" + approvalKey),
        });
      },
    },
  ];
}
