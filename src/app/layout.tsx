import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import Navigation from "@/components/Navigation";

const inter = Inter({
  variable: "--font-geist-sans", // map to Tailwind's default sans
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Carbon Lens AI | Track Product Footprints",
  description: "Scan product barcodes and packaging to instantly discover their carbon footprint, packaging recyclability, and eco score.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-900 flex justify-center items-stretch font-sans">
        {/* Mobile Viewport Wrapper for Desktop, full screen on mobile */}
        <div className="w-full max-w-md bg-[#f8fafc] text-[#0f172a] min-h-screen relative flex flex-col pb-24 shadow-2xl overflow-y-auto">
          <AuthProvider>
            <main className="flex-1 flex flex-col">{children}</main>
            <Navigation />
          </AuthProvider>
        </div>
      </body>
    </html>
  );
}
