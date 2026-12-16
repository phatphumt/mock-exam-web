import type { Metadata } from "next";
import { Anuphan, Inter, JetBrains_Mono } from "next/font/google";
import { MotionProvider } from "@/components/MotionProvider";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import "./globals.css";

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-anuphan",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "phatphummock888",
  description:
    "Bilingual practice exam archive and interactive OMR/written grader with KaTeX math, PDF split view, and REST API",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${anuphan.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <MotionProvider>
          {children}
          <ScrollToTopButton />
        </MotionProvider>
      </body>
    </html>
  );
}
