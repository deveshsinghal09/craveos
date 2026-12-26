import OriginalHome from "./original-home";
import Store from "./store";
const localStore = process.env.NEXT_PUBLIC_LOCAL_STORE === "1";
export const metadata = localStore
  ? {
      title: "GRAZA | High Quality Olive Oil | Local preview",
      description: "Local design preview of the Graza storefront.",
      robots: { index: false, follow: false },
      icons: { icon: "/graza-local/olives.svg" },
    }
  : {};
export default function Home() {
  return localStore ? <Store /> : <OriginalHome />;
}
