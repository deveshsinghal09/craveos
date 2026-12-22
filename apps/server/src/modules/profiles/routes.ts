import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { transaction } from "@craveos/database";
import { address, profile, savedAddress } from "@craveos/contracts";
import { actor, failure } from "../authentication/session.js";
import { revalidate } from "../carts/service.js";
import { readProfile, saveProfile } from "./service.js";
const fields = 'id,label,address_line AS "addressLine",city,lat,lng';
const params = savedAddress.pick({ id: true });
export function profileRoutes(app: FastifyInstance, pool: Pool, secure: boolean) {
  app.get("/api/profile", async (req) => readProfile(pool, await actor(pool, req, secure)));
  app.patch("/api/profile", async (req) => {
    const id = await actor(pool, req, secure);
    const changes = profile.partial().parse(req.body);
    return transaction(pool, async (c) => {
      await c.query("SELECT user_id FROM profiles WHERE user_id=$1 FOR UPDATE", [id]);
      const updated = profile.parse({ ...(await readProfile(c, id)), ...changes });
      await saveProfile(c, id, updated);
      await revalidate(c, id, updated);
      await c.query("INSERT INTO audit_events(user_id,action) VALUES($1,'profile.changed')", [id]);
      return updated;
    });
  });
  app.get("/api/addresses", async (req) =>
    savedAddress
      .array()
      .parse(
        (
          await pool.query(
            "SELECT " + fields + " FROM addresses WHERE user_id=$1 ORDER BY label,id",
            [await actor(pool, req, secure)],
          )
        ).rows,
      ),
  );
  app.route({
    method: "POST",
    url: "/api/addresses",
    handler: async (req, reply) => {
      const owner = await actor(pool, req, secure);
      const a = address.parse(req.body);
      const result = await pool.query(
        "INSERT INTO addresses(user_id,label,address_line,city,lat,lng) VALUES($1,$2,$3,$4,$5,$6) RETURNING " +
          fields,
        [owner, a.label, a.addressLine, a.city, a.lat, a.lng],
      );
      return reply.code(201).send(savedAddress.parse(result.rows[0]));
    },
  });
  app.put("/api/addresses/:id", async (req) => {
    const owner = await actor(pool, req, secure);
    const a = address.parse(req.body);
    const result = await pool.query(
      "UPDATE addresses SET label=$3,address_line=$4,city=$5,lat=$6,lng=$7 WHERE user_id=$1 AND id=$2 RETURNING " +
        fields,
      [owner, params.parse(req.params).id, a.label, a.addressLine, a.city, a.lat, a.lng],
    );
    if (!result.rowCount) throw failure(404);
    return savedAddress.parse(result.rows[0]);
  });
  app.delete("/api/addresses/:id", async (req, reply) => {
    const result = await pool.query("DELETE FROM addresses WHERE user_id=$1 AND id=$2", [
      await actor(pool, req, secure),
      params.parse(req.params).id,
    ]);
    if (!result.rowCount) throw failure(404);
    return reply.code(204).send();
  });
}
