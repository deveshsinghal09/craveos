import type { ActivityEvent } from "@craveos/contracts";
import { CheckCircle2, Clock3, ShieldAlert } from "lucide-react";
const names: Record<ActivityEvent["status"], string> = {
  tool_started: "Calling",
  tool_completed: "Completed",
  tool_failed: "Failed",
  policy_rejected: "Blocked",
  cart_updated: "Cart updated",
  confirmation_required: "Review required",
  order_placed: "Order placed",
};
export function Timeline({ events, busy }: { events: ActivityEvent[]; busy: boolean }) {
  if (!events.length) return null;
  const calls = new Map<number, ActivityEvent[]>();
  for (const event of events) {
    const entries = calls.get(event.call) ?? [];
    entries.push(event);
    calls.set(event.call, entries);
  }
  return (
    <details className="trace">
      <summary className="cursor-pointer">Tool activity · {calls.size}</summary>
      <ol>
        {Array.from(calls, ([id, entries]) => {
          const event = entries.at(-1)!;
          const pending = event.status === "tool_started";
          const failed = ["tool_failed", "policy_rejected"].includes(event.status);
          const Icon = pending ? Clock3 : failed ? ShieldAlert : CheckCircle2;
          return (
            <li key={id}>
              <details>
                <summary className="cursor-pointer">
                  <span className="between">
                    <strong className="row">
                      <Icon size={15} />
                      {event.name.replaceAll("_", " ")}
                    </strong>
                    <span>
                      {pending && !busy ? "Interrupted" : names[event.status]}
                      {!pending && " · " + event.durationMs + " ms"}
                    </span>
                  </span>
                  {!pending && <span>{event.summary.replaceAll("_", " ")}</span>}
                </summary>
                <code>
                  {event.name} {JSON.stringify(event.args)}
                </code>
                {entries.map((entry) => (
                  <div key={entry.status}>
                    {entry.status} · {entry.summary}
                  </div>
                ))}
              </details>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
