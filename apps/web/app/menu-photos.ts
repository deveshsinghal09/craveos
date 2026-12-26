import type { Restaurant } from "@craveos/contracts";
import photos from "./menu-photos.json";

const files = new Map(Object.entries(photos));
export type MenuPhoto = { name: string; slug: string };

export function menuPhotos(dishes: readonly { name: string }[]) {
  const names = new Set(
    dishes.map((d) => d.name.replace(/ \((Regular|Special|Combo|Large)\)$/, "")),
  );
  return [...names].flatMap((name) => {
    const slug = files.get(name);
    return slug ? [{ name, slug }] : [];
  });
}

// Prefer a different eligible dish on each card. Stable ties avoid reshuffling on render.
export function restaurantPhotos(restaurants: Restaurant[]) {
  const uses = new Map<string, number>();
  return restaurants.map((r) => {
    const choices = menuPhotos(r.matches);
    const offset = [...r.id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % (choices.length || 1);
    const photo = [...choices.slice(offset), ...choices.slice(0, offset)].sort(
      (a, b) => (uses.get(a.slug) ?? 0) - (uses.get(b.slug) ?? 0),
    )[0];
    if (photo) uses.set(photo.slug, (uses.get(photo.slug) ?? 0) + 1);
    return { r, photo };
  });
}

export function menuLink(r: Pick<Restaurant, "city" | "id">, photo?: MenuPhoto) {
  const query = new URLSearchParams({ city: r.city });
  if (photo) query.set("dish", photo.slug);
  return "/menu/" + encodeURIComponent(r.id) + "?" + query.toString();
}
