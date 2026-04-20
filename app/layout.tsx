import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import { getSiteDisplayName, getSiteUrl, SITE_HOST } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${getSiteDisplayName()} — 네이버 블로그 글 도우미`,
    template: `%s | ${getSiteDisplayName()}`,
  },
  description: `소상공인 전용 블로그 초안·사진 가이드 생성 · ${SITE_HOST}`,
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: siteUrl,
    siteName: getSiteDisplayName(),
    title: `${getSiteDisplayName()} — 네이버 블로그 글 도우미`,
    description: "소상공인 전용 블로그 초안·사진 가이드 생성",
  },
  ...(siteUrl !== "http://localhost:3000"
    ? { alternates: { canonical: siteUrl } }
    : {}),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
