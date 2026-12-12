import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/caveat";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import { UserContextProvider } from "@/context/AuthContext";
import MainContent from "@/components/layout/main-content";

export const metadata: Metadata = {
  title: { default: "HeartBox · Family memories", template: "%s · HeartBox" },
  description:
    "A private place to share family photos, stories, recipes and traditions.",
  icons: { icon: "/images/icon-blue.png" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try { if(localStorage.getItem("hb-theme")==="dark") document.documentElement.dataset.theme="dark" } catch {}`,
          }}
        />
      </head>
      <body className="bg-main font-sans text-ink antialiased">
        <Toaster
          position="top-center"
          toastOptions={{
            style: { background: "var(--surface)", color: "var(--ink)" },
          }}
        />
        <UserContextProvider>
          <MainContent>{children}</MainContent>
        </UserContextProvider>
      </body>
    </html>
  );
}
