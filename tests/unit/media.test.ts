import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
const food = (name: string) =>
  readFileSync(new URL("../../apps/web/public/food/" + name, import.meta.url));
it.each(["craveos", "burger", "biryani", "dosa-plate", "tikka", "together", "tiffin"])(
  "ships playable media and a still for %s",
  (name) => {
    const gif = name === "tiffin";
    const clip = food(name + (gif ? ".gif" : ".mp4"));
    expect(clip.toString("ascii", gif ? 0 : 4, gif ? 3 : 8)).toBe(gif ? "GIF" : "ftyp");
    const poster = food(name + (gif ? "-open.jpg" : "-poster.jpg"));
    expect(poster.readUInt16BE()).toBe(0xffd8);
  },
);
