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
