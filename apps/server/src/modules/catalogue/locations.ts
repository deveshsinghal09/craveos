import type { Profile } from "@craveos/contracts"; // Fixed means of v1 restaurant coordinates, rounded to five decimal places.
export const centers: Record<Profile["city"], [number, number]> = {
  Bengaluru: [12.96801, 77.5871],
  Mumbai: [19.05897, 72.87822],
  Delhi: [28.62248, 77.21457],
  Hyderabad: [17.38923, 78.48036],
  Pune: [18.51159, 73.87447],
  Chennai: [13.06893, 80.27467],
};
