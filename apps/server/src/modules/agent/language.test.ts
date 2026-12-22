import { expect, it } from "vitest";
import { normalize } from "./language.js";
import { parseLocal, command } from "./intent.js";
it("normalizes Hindi numerals and allergy traps without broadening consent", () => {
  expect(parseLocal(normalize("जैन डोसा ३०० के अंदर, अंडा नहीं, मूँगफली नहीं, दूध नहीं"))).toMatchObject({
    diet: "jain",
    budget: 300,
    allergens: ["egg", "peanut", "dairy"],
  });
  expect(parseLocal(normalize("veg bina moongfali aur anda"))).toMatchObject({
    allergens: ["peanut", "egg"],
  });
  expect(parseLocal(normalize("इसको दो कर दो")).quantity).toBe(2);
  expect(parseLocal(normalize("Replace the paneer with something less spicy."))).toMatchObject({
    action: "replace",
    spice: "less",
  });
  for (const text of [
    "हाँ",
    "haan",
    "ऑर्डर मत करो",
    "abhi confirm mat karo",
    "order confirm karo par ruk jao",
  ])
    expect(command(normalize(text))).not.toBe("approve");
});
