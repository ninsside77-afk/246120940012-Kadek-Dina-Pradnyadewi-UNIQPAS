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
    <main className="min-h-screen bg-white p-6">
      <div className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold text-[#14171F] mb-6">Login Pengguna</h1>

        {error && (
          <div className="bg-red-100 text-red-800 p-4 rounded mb-4" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#14171F] mb-2">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full min-h-12 border border-[#E1E4EA] rounded-lg px-3 py-2 focus:outline-none focus:border-[#D90000]"
              placeholder="staf-lw@contoh.test"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[#14171F] mb-2">
              Kata Sandi
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full min-h-12 border border-[#E1E4EA] rounded-lg px-3 py-2 focus:outline-none focus:border-[#D90000]"
              placeholder="demo1234"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-12 bg-[#D90000] text-white rounded-lg font-medium hover:bg-[#BC0000] disabled:opacity-60"
          >
            {loading ? "Memeriksa..." : "Masuk"}
          </button>
        </form>

        <div className="mt-6 text-sm text-gray-600 space-y-1">
          <p className="font-medium text-[#14171F]">Akun demo (kata sandi: demo1234)</p>
          <p>manajer@contoh.test — manajer</p>
          <p>staf-lw@contoh.test — staf Living World</p>
          <p>runner-lw@contoh.test — runner Living World</p>
          <p>staf-ib@contoh.test — staf Icon Bali</p>
          <p>runner-ib@contoh.test — runner Icon Bali</p>
        </div>
      </div>
    </main>
  );
}
