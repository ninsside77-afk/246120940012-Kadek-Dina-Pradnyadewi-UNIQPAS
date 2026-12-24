"use client";
import { useRouter } from "next/navigation";

export default function LogoutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/login");
        router.refresh();
      }}
      className="inline-flex min-h-12 items-center text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] hover:text-[#1B1B1B]"
    >
      Keluar
    </button>
  );
}
