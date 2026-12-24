"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal");
        setLoading(false);
        return;
      }
      router.replace(data.redirect || "/");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan, coba lagi");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-md mx-auto">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mb-8">
          Masuk tim toko
        </h1>

        {error && (
          <div className="bg-white border border-[#D90000] text-[#D90000] text-sm font-medium p-4 mb-4" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label htmlFor="email" className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] mb-2">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full h-12 border border-[#E0E0E0] bg-white px-4 text-[15px] text-[#1B1B1B] placeholder:text-[#9A9A9A] focus:outline-none focus:border-[#1B1B1B] focus:ring-2 focus:ring-[#E0E0E0]"
              placeholder="staf-lw@contoh.test"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] mb-2">
              Kata Sandi
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full h-12 border border-[#E0E0E0] bg-white px-4 text-[15px] text-[#1B1B1B] placeholder:text-[#9A9A9A] focus:outline-none focus:border-[#1B1B1B] focus:ring-2 focus:ring-[#E0E0E0]"
              placeholder="demo1234"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.12em] hover:bg-[#BC0000] disabled:opacity-60"
          >
            {loading ? "Memeriksa..." : "Masuk"}
          </button>
        </form>
      </div>
    </main>
  );
}