import type { ActivityEvent } from "@craveos/contracts";
import { CheckCircle2, Clock3, ShieldAlert } from "lucide-react";
const names: Record<ActivityEvent["status"], string> = {
  tool_started: "In progress",
  tool_completed: "Completed",
  tool_failed: "Couldn’t finish",
  policy_rejected: "Blocked",
  cart_updated: "Cart updated",
  confirmation_required: "Review required",
  order_placed: "Order placed",
};
const tasks = new Map(
  Object.entries({
    recall_preferences: "Checking your favourites",
    list_my_groups: "Finding shared orders",
    change_cart_budget: "Updating your budget",
    search_restaurants: "Finding restaurants",
    search_dishes: "Finding dishes",
    get_menu: "Checking the menu",
    add_to_cart: "Adding to your cart",
    update_cart_item: "Changing portions",
    remove_from_cart: "Removing a dish",
    replace_cart_item: "Replacing a dish",
    view_cart: "Checking your cart",
    preview_order: "Reviewing your total",
    place_order: "Placing your order",
    track_order: "Checking delivery",
    cancel_order: "Cancelling your order",
    get_user_preferences: "Checking your preferences",
    get_order_history: "Finding past orders",
    get_contextual_suggestions: "Choosing suggestions",
    create_group_order: "Starting a group order",
    view_group_order: "Checking the shared cart",
  }),
);
export function activityName(name: string) {
  return tasks.get(name) ?? "Checking your request";
}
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
      <summary className="cursor-pointer">Genie’s steps · {calls.size}</summary>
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
                      {activityName(event.name)}
                    </strong>
                    <span>
                      {pending && !busy ? "Interrupted" : names[event.status]}
                      {!pending && " · " + event.durationMs + " ms"}
                    </span>
                  </span>
                </summary>
                {entries.map((entry) => (
                  <div key={entry.status}>
                    {activityName(entry.name)} · {names[entry.status]}
                    {/^(Total ₹[0-9,.]+|[0-9]+ results)$/.test(entry.summary) &&
                      " · " + entry.summary}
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
