export const chickenCourses = [
  {
    name: "Chicken biryani",
    q: "Chicken Biryani",
    photo:
      process.env.NEXT_PUBLIC_BIRYANI_FILM === "1"
        ? "biryani-poster.jpg"
        : "menu/hyderabadi-chicken-biryani.jpg",
  },
  {
    name: "Chicken tikka",
    q: "Chicken",
    photo:
      process.env.NEXT_PUBLIC_TIKKA_FILM === "1"
        ? "tikka-poster.jpg"
        : "menu/chettinad-chicken.jpg",
  },
] as const;
export const courses = [
  { name: "Biryani", q: "Biryani", photo: "hero.png" },
  { name: "Paneer", q: "Paneer", photo: "paneer.webp" },
  { name: "Chinese", q: "Chinese", photo: "noodles.jpg" },
  { name: "Street Food", q: "Street Food", photo: "street.jpg" },
  { name: "South Indian", q: "South Indian", photo: "dosa.jpg" },
  { name: "Desserts", q: "Desserts", photo: "dessert.jpg" },
];
export const coursePhotos = courses.map((c) => "/food/" + c.photo);
