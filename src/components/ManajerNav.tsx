"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/manajer", label: "Dashboard" },
  { href: "/manajer/kelola", label: "Kelola" },
  { href: "/manajer/pengaturan", label: "Pengaturan" },
  { href: "/manajer/qr", label: "Cetak QR" },
  { href: "/manajer/riwayat", label: "Riwayat" },
];

export default function ManajerNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-2 mb-6" aria-label="Navigasi manajer">
      {LINKS.map((l) => {
        const active = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`min-h-12 px-4 flex items-center text-[13px] font-semibold uppercase tracking-[0.1em] border ${
              active ? "bg-[#D90000] text-white border-[#D90000]" : "bg-white text-[#1B1B1B] border-[#E0E0E0]"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
