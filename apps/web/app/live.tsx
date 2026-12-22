"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { liveSnapshot, type LiveSnapshot } from "@craveos/contracts";
import { notify } from "./kit";
import { usePathname } from "next/navigation";
const Live = createContext<LiveSnapshot | undefined>(undefined);
export const useLive = () => useContext(Live);
export function LiveProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [snapshot, set] = useState<LiveSnapshot>();
  useEffect(() => {
    set(undefined);
    if (["/", "/login", "/signup", "/account", "/onboarding"].includes(path)) return;
    let channel: EventSource | undefined,
      closed = false;
    let last: LiveSnapshot | undefined;
    const match = path.match(/^\/orders\/([\da-f-]{36})$/i);
    void fetch("/api/profile", { cache: "no-store" })
      .then((res) => {
        if (!res.ok || closed) return;
        channel = new EventSource("/api/live" + (match ? "?orderId=" + match[1] : ""));
        channel.onmessage = (e) => {
          if (closed) return;
          const data = liveSnapshot.parse(JSON.parse(e.data));
          if (last)
            for (const order of data.orders) {
              const before = last.orders.find((o) => o.orderId === order.orderId);
              const status = order.events.at(-1)?.status;
              if (status && before?.events.at(-1)?.status !== status)
                notify("Simulated delivery · " + status.replaceAll("_", " ").toLowerCase());
            }
          last = data;
          set(data);
        };
        channel.onerror = () => {
          if (!closed) set(undefined);
        };
      })
      .catch(() => set(undefined));
    return () => {
      closed = true;
      channel?.close();
    };
  }, [path]);
  return <Live.Provider value={snapshot}>{children}</Live.Provider>;
}
