import Shell from "./shell";
import type { ReactNode } from "react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces/full.css";

import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./pantry.css";
import "./store.css";
export const metadata = {
  title: "CraveOS · Powered by Twiggy",
  description: "Your cravings. Your rules. Any assistant.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={process.env.NEXT_PUBLIC_STORE_TYPE === "1" ? "store-type" : undefined}
      suppressHydrationWarning
    >
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('crave-theme')||'light'}catch{}",
          }}
        />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
