import type { Metadata } from "next";
import "./globals.css";
import { Outfit } from "next/font/google";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-outfit",
});

const bodyClass = outfit.variable + " min-h-full flex-col bg-[#F5F5F5]";
const headingClass = outfit.className + " font-bold text-lg text-[#14171F]";

export const metadata: Metadata = {
  title: "UNIQ PAS",
  description: "Pantau antrean dan size fitting room (data simulasi)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className={bodyClass}>
        <div>
          <header className="bg-white border-b border-[#E1E4EA]">
            <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
              <h1 className={headingClass}>
  <span>UNIQ</span>
  <span className="bg-[#D90000] text-white px-2 py-0.5 rounded-full ml-1 relative">
    PAS
    <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1 h-1 bg-white rounded-full"></span>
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