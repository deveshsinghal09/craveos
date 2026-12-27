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

it("preserves mixed speech constraints and negation", () => {
  expect(parseLocal(normalize("स्पाइसी veg पनीर 350 के अंदर पीनट्स नहीं"))).toMatchObject({
    diet: "veg",
    budget: 350,
    allergens: ["peanut"],
  });
  expect(normalize("अभी order मत करो")).toBe("do not place the order");
});

it("retains budgets and peanuts in Hindi and Romanized speech drafts", () => {
  expect(parseLocal(normalize("मुझे ₹300 के अंदर पनीर चाहिए, मूंगफली नहीं चाहिए।"))).toMatchObject({
    dish: "paneer",
    budget: 300,
    allergens: ["peanut"],
  });
  expect(
    parseLocal(normalize("Bhai, mujhe spicy chicken biryani chahiye, budget 500, peanuts nahi.")),
  ).toMatchObject({ dish: "chicken biryani", spice: "spicy", budget: 500, allergens: ["peanut"] });
});

it.each([
  "Bhai, spicy veg dosa ₹300 ke andar, peanuts nahi chahiye.",
  "भाई, spicy veg dosa teen sou rupies ke andar. Peanuts nahi chahiye.",
  "वेज डोसा तीन सौ रुपये के अंदर मूंगफली नहीं",
])("keeps the budget and allergy in reviewed dictation: %s", (text) => {
  expect(parseLocal(normalize(text))).toMatchObject({
    budget: 300,
    diet: "veg",
    allergens: ["peanut"],
  });
});
