"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { profile, type Profile, liveSnapshot, type LiveSnapshot } from "@craveos/contracts";
import { notify, useData } from "./kit";
import { usePathname } from "next/navigation";
const ProfileContext = createContext<Profile | undefined>(undefined);
export const useProfile = () => useContext(ProfileContext);
const Guest = createContext(false);
export function useFoodDiscovery() {
  const user = useProfile();
  const guest = useContext(Guest);
  const meat = guest || user?.diet === "nonveg";
  const seafood = meat && !user?.allergens.includes("shellfish");
  return { meat, seafood };
}
const Live = createContext<LiveSnapshot | undefined>(undefined);
export const useLive = () => useContext(Live);
export function LiveProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { value: user, error, reload } = useData("profile", profile.parse);
  useEffect(() => {
    window.addEventListener("crave-session", reload);
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("crave-session", reload);
      window.removeEventListener("focus", reload);
    };
  }, []);
  const [snapshot, set] = useState<LiveSnapshot>();
  useEffect(() => {
    set(undefined);
    if (!user || ["/login", "/signup", "/account", "/onboarding"].includes(path)) return;
    let closed = false;
    let last: LiveSnapshot | undefined;
    const match = path.match(/^\/orders\/([\da-f-]{36})$/i);
    const channel = new EventSource("/api/live" + (match ? "?orderId=" + match[1] : ""));
    channel.onmessage = (e) => {
      if (closed) return;
      let data: LiveSnapshot;
      try {
        data = liveSnapshot.parse(JSON.parse(e.data));
      } catch {
        // Drop malformed events without closing the stream. A later snapshot resynchronizes it.
        set(undefined);
        return;
      }
      if (last)
        for (const order of data.orders) {
          const before = last.orders.find((o) => o.orderId === order.orderId);
          const status = order.events.at(-1)?.status;
          if (status && before?.events.at(-1)?.status !== status)
            notify("Order status · " + status.replaceAll("_", " ").toLowerCase());
        }
      last = data;
      set(data);
    };
    channel.onerror = () => {
      if (!closed) set(undefined);
    };

    return () => {
      closed = true;
      channel?.close();
    };
  }, [path, user]);
  return (
    <ProfileContext.Provider value={user}>
      <Guest.Provider value={!user && error === "Sign in to continue."}>
        <Live.Provider value={snapshot}>{children}</Live.Provider>
      </Guest.Provider>
    </ProfileContext.Provider>
  );
}
