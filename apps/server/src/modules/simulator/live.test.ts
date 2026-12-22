import { it, expect } from "vitest";
import { liveSnapshot } from "@craveos/contracts";
import { shopper } from "../carts/fixture.js";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "replays an owned simulated timeline across disconnects and isolates other sessions",
  async () => {
    const { app, h, signup, request, setTime, settings, close } = await shopper();

    const ac = new AbortController();
    try {
      const other = await signup();
      const addressId = (
        await request("POST", "/api/addresses", {
          label: "Home",
          addressLine: "Test lane",
          city: "Bengaluru",
          lat: 13,
          lng: 77,
        })
      ).json().id;
      await request("POST", "/api/cart/items", { dishId: "D0001", quantity: 1 });
      const confirmationId = (await request("POST", "/api/orders/preview", { addressId })).json()
        .confirmationId;
      const id = (await request("POST", "/api/orders", { confirmationId, confirm: true })).json()
        .id;
      expect(id).toBeTruthy();
      const path = "/api/live?orderId=" + id;
      expect((await app.inject({ url: path })).statusCode).toBe(401);
      expect((await request("GET", path, undefined, other)).statusCode).toBe(404);
      const base = await app.listen({ host: "127.0.0.1", port: 0 });
      const url = base + path;
      async function listen(headers = h, path = url) {
        const res = await fetch(path, {
          headers: { ...headers, connection: "close" },
          signal: AbortSignal.any([ac.signal, AbortSignal.timeout(8000)]),
        });
        expect(res.headers.get("content-type")).toContain("text/event-stream");
        const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        async function read() {
          while (!buffer.includes("\n\n")) {
            const chunk = await reader.read();
            if (chunk.done) throw Error("stream closed");
            buffer += chunk.value;
          }
          const end = buffer.indexOf("\n\n");
          const line = buffer
            .slice(0, end)
            .split("\n")
            .find((l) => l.startsWith("data: "))!;
          buffer = buffer.slice(end + 2);
          return liveSnapshot.parse(JSON.parse(line.slice(6)));
        }
        return { read, reader };
      }
      const observer = await listen(other, base + "/api/live");
      expect((await observer.read()).orders).toEqual([]);
      const first = await listen();
      expect((await first.read()).orders[0]?.events[0]?.status).toBe("PLACED");
      setTime(new Date(settings.now().getTime() + 1100));
      expect((await first.read()).orders[0]?.events.at(-1)?.status).toBe("ACCEPTED");
      void first.reader.cancel();
      setTime(new Date(settings.now().getTime() + 3600000));
      const resumed = await listen();
      expect((await resumed.read()).orders[0]?.events.map((e) => e.status)).toEqual([
        "PLACED",
        "ACCEPTED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
      ]);
    } finally {
      ac.abort();
      app.server.closeAllConnections();
      await close();
    }
  },
  20000,
);
