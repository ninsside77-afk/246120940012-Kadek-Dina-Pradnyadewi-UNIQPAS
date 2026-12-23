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
    <nav className="flex flex-wrap gap-2 mb-4" aria-label="Navigasi manajer">
      {LINKS.map((l) => {
        const active = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`min-h-10 px-3 flex items-center rounded-lg text-sm font-medium border ${
              active ? "bg-[#14171F] text-white border-[#14171F]" : "bg-white text-[#14171F] border-[#E1E4EA]"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
