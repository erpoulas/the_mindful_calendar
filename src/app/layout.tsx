import type { Metadata } from "next";
import { Geist_Mono, League_Gothic, Beth_Ellen } from "next/font/google";
import "@fontsource/open-sauce-sans/500.css";
import "@fontsource/open-sauce-sans/600.css";
import "@fontsource/open-sauce-sans/700.css";
import { ScrollbarReveal } from "@/components/scrollbar-reveal";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const leagueGothic = League_Gothic({
  variable: "--font-league-gothic",
  subsets: ["latin"],
});

const bethEllen = Beth_Ellen({
  variable: "--font-beth-ellen",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Mindful Planner",
  description: "An intention-based calendar and journal.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistMono.variable} ${leagueGothic.variable} ${bethEllen.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ScrollbarReveal />
        {children}
      </body>
    </html>
  );
}
