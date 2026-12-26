import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import { cityContext, suggest } from "./modules/catalogue/context.js";
import { weather, period } from "./modules/catalogue/weather.js";
import {
  city,
  suggestionPage,
  dishesPage,
  searchQuery,
  menuPage,
  restaurantsPage,
} from "@craveos/contracts";
import type { Settings } from "./modules/policies/commerce.js";
import { actor, cookieName } from "./modules/authentication/session.js";

import { search } from "./modules/catalogue/search.js";

import { approvalRoutes } from "./modules/agent/approval.js";
import { groupRoutes } from "./modules/groups/routes.js";
import { orderRoutes } from "./modules/orders/routes.js";
import { cartRoutes } from "./modules/carts/routes.js";
export type Route = {
  method: "GET" | "POST" | "DELETE" | "PATCH";
  path: string;
  summary: string;
  response: z.ZodType;
  query?: z.ZodObject;
  body?: z.ZodType;
  params?: z.ZodObject;
  public?: boolean;
  run: (req: FastifyRequest) => Promise<unknown>;
};
function schema(s: z.ZodType, input = false) {
  const json = z.toJSONSchema(s, { io: input ? "input" : "output", unrepresentable: "any" });
  delete json.$schema;
  return json;
}
function document(routes: Route[], secure: boolean) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const r of routes) {
    const path = r.path.replace(/:(\w+)/g, "{$1}");
    const parameters = [];
    for (const [source, obj] of [
      ["query", r.query],
      ["path", r.params],
    ] as const) {
      if (obj)
        for (const [name, s] of Object.entries(obj.shape as Record<string, z.ZodType>))
          parameters.push({
            name,
            in: source,
            required: source === "path" || !s.safeParse(undefined).success,
            schema: schema(s, true),
          });
    }
    if (r.method !== "GET")
      for (const [name, value] of [
        ["Origin", z.url()],
        ["X-CraveOS", z.literal("1")],
      ] as const)
        parameters.push({ name, in: "header", required: true, schema: schema(value) });
    const methods = (paths[path] ??= {});
    methods[r.method.toLowerCase()] = {
      summary: r.summary,
      parameters,
      security: r.public ? [{}, { session: [] }] : [{ session: [] }],
      ...(r.body
        ? {
            requestBody: {
              required: true,
              content: { "application/json": { schema: schema(r.body, true) } },
            },
          }
        : {}),
      responses: {
        200: {
          description: "Success",
          content: { "application/json": { schema: schema(r.response) } },
        },
        default: {
          description: "Request failed",
          content: {
            "application/json": {
              schema: schema(z.object({ error: z.object({ code: z.string(), status: z.int() }) })),
            },
          },
        },
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: { title: "CraveOS Commerce", version: "0.3.0" },
    components: {
      securitySchemes: {
        session: { type: "apiKey", in: "cookie", name: secure ? "__Host-craveos" : "craveos" },
      },
    },
    paths,
  };
}
const restaurantParams = z.strictObject({ id: z.string().max(100) });
export function commerceRoutes(
  app: FastifyInstance,
  pool: Pool,
  secure: boolean,
  settings: Settings,
) {
  async function discover(req: FastifyRequest, id?: string, dishes = false) {
    const owner = req.cookies[cookieName(secure)] ? await actor(pool, req, secure) : undefined;
    return search(pool, searchQuery.parse(req.query), settings, id, owner, dishes);
  }
  const weatherQuery = z.strictObject({ city });
  const routes: Route[] = [
    {
      method: "GET",
      path: "/api/weather",
      summary: "Current city conditions for meal discovery",
      public: true,
      query: weatherQuery,
      response: suggestionPage.shape.context,
      run: async (req) => {
        const { city } = weatherQuery.parse(req.query);
        return cityContext(city, period(settings.now()), await weather(city));
      },
    },
    {
      method: "GET",
      path: "/api/suggestions",
      summary: "Personalized meal picks for current conditions",
      query: searchQuery,
      response: suggestionPage,
      run: async (req) =>
        suggest(pool, await actor(pool, req, secure), searchQuery.parse(req.query), settings),
    },
    {
      method: "GET",
      path: "/api/dishes",
      summary: "Search and paginate eligible dishes across restaurants",
      public: true,
      query: searchQuery,
      response: dishesPage,
      run: (req) => discover(req, undefined, true),
    },
    ...cartRoutes(pool, secure, settings),
    ...groupRoutes(pool, secure, settings),
    ...orderRoutes(pool, secure, settings),
    ...approvalRoutes(pool, secure, settings),
    {
      method: "GET",
      path: "/api/restaurants",
      summary: "Find restaurants and eligible dishes",
      public: true,
      query: searchQuery,
      response: restaurantsPage,
      run: (req) => discover(req),
    },
    {
      method: "GET",
      path: "/api/restaurants/:id/menu",
      summary: "Filter a restaurant menu",
      public: true,
      query: searchQuery,
      params: restaurantParams,
      response: menuPage,
      run: (req) => discover(req, restaurantParams.parse(req.params).id),
    },
  ];
  const spec = document(routes, secure);
  app.get("/openapi.json", async () => spec);
  for (const r of routes)
    app.route({
      method: r.method,
      url: r.path,
      config: { rateLimit: { max: 240, timeWindow: 60000 } },
      handler: async (req) => {
        const value = await r.run(req);
        const parsed = r.response.safeParse(value);
        if (!parsed.success) throw Error("Invalid commerce response");
        return parsed.data;
      },
    });
}
