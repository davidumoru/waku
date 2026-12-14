import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ToastRegion } from "@ui-sdk/react/toast";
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
  title: "waku",
  description: "Frames for screenshots and screen recordings.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <ToastRegion side="bottom" align="center" />
      </body>
    </html>
  );
}
