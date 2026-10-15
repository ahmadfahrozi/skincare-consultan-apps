import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SkinCheck - Katalog & Verifikasi Skincare",
  description: "Katalog produk skincare dan cek verifikasi BPOM.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AiConsultantWidget from "@/components/AiConsultantWidget";
import { cookies } from "next/headers";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const isLoggedIn = !!token;
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-gray-50/30 text-gray-900">
        <Header isLoggedIn={isLoggedIn} />
        <main className="flex-grow flex flex-col pt-16 sm:pt-20">{children}</main>
        <Footer />
        <AiConsultantWidget />
      </body>
    </html>
  );
}
