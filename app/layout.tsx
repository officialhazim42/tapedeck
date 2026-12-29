import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TapeDeck · Free video and audio converter", template: "%s · TapeDeck" },
  description: "Convert your videos to MP3, M4A or WAV, and save YouTube content you have permission to copy.",
  icons: { icon: "/assets/icon.webp" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = (await cookies()).get("theme")?.value;
  const theme = c === "light" || c === "dark" ? c : undefined;
  return (
    <html lang="en" data-theme={theme}>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <div className="chassis">
          <Header theme={theme} />
          <main id="main">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
