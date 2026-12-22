import Shell from "./shell";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
export const metadata = {
  title: "CraveOS · Powered by Twiggy",
  description: "Your cravings. Your rules. Any assistant.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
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
