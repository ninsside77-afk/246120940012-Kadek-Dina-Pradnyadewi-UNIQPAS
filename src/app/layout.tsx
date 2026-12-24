import type { Metadata } from "next";
import "./globals.css";
import { Outfit } from "next/font/google";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-outfit",
});

const bodyClass = outfit.variable + " min-h-full flex-col bg-white text-[#1B1B1B]";
const headingClass =
  outfit.className + " text-[17px] leading-none font-extrabold tracking-tight text-[#1B1B1B]";

export const metadata: Metadata = {
  title: "UNIQ PAS",
  description: "Pantau antrean dan size fitting room (data simulasi)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className={bodyClass}>
        <div>
          <header className="bg-white border-b border-[#E0E0E0]">
            <div className="max-w-4xl mx-auto px-5 h-14 flex items-center justify-between">
              <h1 className={headingClass}>
                <span>UNIQ</span>
                <span className="bg-[#D90000] text-white px-2 py-0.5 ml-1 relative">
                  PAS
                  <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1 h-1 bg-white"></span>
                </span>
              </h1>
            </div>
          </header>
          <main className="flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}