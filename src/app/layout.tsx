import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AiConsultantWidget from "@/components/AiConsultantWidget";
import { getCurrentUser } from "@/lib/auth";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SKINCHECK — Futuristic Beauty Intelligence & Skincare Commerce",
  description:
    "Platform beauty-tech dan kurasi skincare profesional dengan analisis visual wajah, kandungan aktif, timeline rutinitas, dan verifikasi BPOM.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <html
      lang="id"
      className={`${cormorant.variable} ${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FAF8F4] ambient-canvas text-[#171816] font-sans selection:bg-[#DDE6DD] selection:text-[#171816]">
        <Header user={user} isLoggedIn={!!user} />
        <main className="flex-grow flex flex-col pt-16 sm:pt-20 pb-20 lg:pb-0">
          {children}
        </main>
        <Footer />
        <AiConsultantWidget />
      </body>
    </html>
  );
}
