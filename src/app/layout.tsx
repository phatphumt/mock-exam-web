import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import { MotionProvider } from "@/components/MotionProvider";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { VIEW_INIT_SCRIPT } from "@/lib/ui-prefs";
import "./globals.css";

const thai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: "variable",
  variable: "--font-thai",
  display: "swap",
  // Apple devices never use this font, so only fetch it where it is needed
  preload: false,
});

export const metadata: Metadata = {
  title: "phatphummock888",
  description: "คลังข้อสอบจำลอง ทำบนเว็บหรือเปิดเป็น PDF พร้อมตรวจคำตอบ",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // These scripts mark the theme and view before first paint, so <html> can differ from the server's
    <html lang="th" className={thai.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_INIT_SCRIPT};${VIEW_INIT_SCRIPT}` }} />
      </head>
      <body className="bg-background text-foreground antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          ข้ามไปที่เนื้อหา
        </a>
        <MotionProvider>
          {children}
          <ScrollToTopButton />
        </MotionProvider>
      </body>
    </html>
  );
}
