// Normalize commands before intent parsing. Never translate a vague affirmative to consent.
const vocabulary: Record<string, string> = {
  ऑर्डर: "order",
  आर्डर: "order",
  अभी: "abhi",
  मत: "mat",
  करो: "karo",
  कर: "kar",
  दो: "do",
  एक: "one",
  तीन: "three",
  चार: "four",
  इसको: "isko",
  इसे: "isko",
  जगह: "jagah",
  कम: "kam",
  कुछ: "kuch",
  की: "ki",
  के: "ke",
  अंदर: "andar",
  रुपये: "rupees",
  रुपए: "rupees",
  मिनट: "minute",
  बजट: "budget",
  मेरा: "mera",
  कहाँ: "kahan",
  कहां: "kahan",
  है: "hai",
  पनीर: "paneer",
  डोसा: "dosa",
  मसाला: "masala",
  इडली: "idli",
  बिरयानी: "biryani",
  चाय: "tea",
  चिकन: "chicken",
  शाकाहारी: "veg",
  शाकाहार: "veg",
  वेज: "veg",
  मांसाहारी: "nonveg",
  जैन: "jain",
  एगेटेरियन: "eggetarian",
  स्पाइसी: "spicy",
  पीनेट: "peanut",
  पीनट: "peanut",
  पीनट्स: "peanut",
  नॉनवेज: "nonveg",
  में: "mein",
  तीखा: "spicy",
  तीखी: "spicy",
  मसालेदार: "spicy",
  मूंगफली: "peanut",
  मूँगफली: "peanut",
  मूंगफलीयां: "peanut",
  बादाम: "almond",
  काजू: "cashew",
  दूध: "dairy",
  अंडा: "egg",
  अंडे: "egg",
  सोया: "soy",
  ग्लूटेन: "gluten",
  एलर्जी: "allergic",
  नहीं: "nahi",
  नही: "nahi",
  बिना: "without",
  चाहिए: "chahiye",
  कार्ट: "cart",
  दिखाओ: "show",
  जोड़ो: "add",
  जोड़ो: "add",
  हटाओ: "remove",
  पुष्टि: "pushti",
  कन्फर्म: "confirm",
  अंतिम: "final",
  मछली: "fish",
  तिल: "sesame",
  अखरोट: "walnut",
  गेहूं: "wheat",
  नट्स: "nuts",
  moongfali: "peanut",
  mungfali: "peanut",
  moongphali: "peanut",
  mungphali: "peanut",
  singdana: "peanut",
  shakahari: "veg",
  shaakahari: "veg",
  teekha: "spicy",
  tikha: "spicy",
  anda: "egg",
  ande: "egg",
  doodh: "dairy",
  dudh: "dairy",
  bina: "without",
  kaju: "cashew",
  badam: "almond",
};
export function normalize(raw: string) {
  const text = raw
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/[।.!?]+$/, "")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406))
    .replace(/[\p{L}\p{M}]+/gu, (w) => (Object.hasOwn(vocabulary, w) ? vocabulary[w]! : w))
    .replace(/\s+/g, " ");
  if (
    /\bmat\b.*\b(karo|kar|order|confirm|lagao)\b|\b(order|confirm|place|pushti)\s+(abhi )?(mat|nahi|nahin|nhi)\s*(kar|karo|lagao)?$/.test(
      text,
    )
  )
    return "do not place the order";
  if (/^(mera )?order (kahan|kaha|kidhar) hai$/.test(text)) return "where is my food";
  if (/^(order (confirm|pushti) karo|order ki pushti karo|mera order confirm karo)$/.test(text))
    return "confirm this order";
  if (/^(isko|ise) (add karo|add|cart mein add karo)$/.test(text)) return "add it";
  if (/^(mera )?(final cart|cart) (show|dikhao)$/.test(text))
    return text.includes("final") ? "final cart" : "show my cart";
  return text
    .replace(
      /\b(egg|dairy|peanut|gluten|soy|nuts|shellfish) (?:bilkul )?mat (?:daalna|dalna|daalo|dalo)/g,
      "without $1",
    )
    .replace(
      /(?<!thousand|hazaar|hazar|हजार|हज़ार|point|decimal|[\d. ])(?:^| )([\p{L}\p{M}]+) (?:hundred|sau|sou|सौ) (?:rupees?|rupies|rupaye|rs) (?=(?:ke|se) (?:andar|kam)\b)/gu,
      (phrase: string, word: string) => {
        const hundreds: Record<string, number> = {
          one: 1,
          ek: 1,
          two: 2,
          do: 2,
          three: 3,
          teen: 3,
          four: 4,
          char: 4,
          chaar: 4,
          five: 5,
          paanch: 5,
          panch: 5,
          six: 6,
          chhe: 6,
          seven: 7,
          saat: 7,
          eight: 8,
          aath: 8,
          nine: 9,
          nau: 9,
        };
        return Object.hasOwn(hundreds, word) ? " " + hundreds[word] + "00 rupees " : phrase;
      },
    )
    .replace(/(\d+)\s*(?:rupees? |rs )?(?:ke|se) (andar|kam)\b/g, "under $1")
    .replace(
      /(?:isko|ise) (do|one|two|three|four|\d+) kar (do|karo)/g,
      (_, q: string) => "make it " + (q === "do" ? "two" : q),
    )
    .replace(/^(\w+) ki jagah /, "replace $1 with ")
    .replace(/\bkam spicy\b/g, "less spicy")
    .replace(/\b(non|नॉन)[ -]+veg\b/g, "nonveg")
    .replace(/\b(nahi|nahin|nhi)\b/g, "avoid")
    .replace(/\b(fish|chicken|wheat|garlic|onion|meat) avoid\b/g, "avoid $1")
    .replace(/\bnuts? avoid\b/g, "avoid nuts")
    .replace(/^budget (\d+) kar (do|karo)/, "set budget $1");
}
export function localReply(raw: string, answer: string) {
  if (!/[\u0900-\u097f]|\b(bhai|karo|isko|jagah|kahan|nahi|andar|kar do)\b/i.test(raw))
    return answer;
  const hindi = /[\u0900-\u097f]/.test(raw);
  const msg = (hi: string, roman: string) => (hindi ? hi : roman);
  if (answer.startsWith("I discarded"))
    return msg("ऑर्डर नहीं किया। पुरानी पुष्टि हटा दी है।", "Order nahi kiya. Purani approval hata di.");
  if (answer.startsWith("I’ll keep"))
    return msg("कुल बजट ", "Kul budget ") + answer.slice(answer.indexOf("₹"));
  if (answer.startsWith("Your latest simulated"))
    return (
      msg("आपके सिम्युलेटेड ऑर्डर की स्थिति — ", "Aapke simulated order ka status — ") +
      answer.split(" is ").at(-1)
    );
  if (answer.startsWith("No eligible"))
    return msg(
      "इन शर्तों में कोई डिश नहीं मिली। बजट, समय या स्वाद में क्या बदलें?",
      "Koi dish nahi mili. Budget, time ya taste mein kya badlein?",
    );
  if (answer.includes("Add this to your cart?"))
    return answer
      .replace(" from ", " · ")
      .replace(" costs ", " · ")
      .replace("Rated ", msg("रेटिंग ", "Rating "))
      .replace("spice ", msg("तीखापन ", "Spice "))
      .replace("estimated delivery ", msg("अनुमानित समय ", "Delivery estimate "))
      .replace("Add this to your cart?", msg("कार्ट में जोड़ें?", "Cart mein daalein?"));
  if (answer.startsWith("Simulated order placed"))
    return msg("सिम्युलेटेड ऑर्डर दर्ज किया गया। ", "Simulated order place ho gaya. ") + answer;
  if (answer.includes("Total ")) return answer.replace("Total ", msg("कुल ", "Kul "));
  return msg("जिनी · ", "Genie · ") + answer;
}
