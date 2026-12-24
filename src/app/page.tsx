import Link from "next/link";

const STORES = [
  { code: "living-world", name: "Living World Denpasar" },
  { code: "icon-bali", name: "Icon Bali Mall" },
  { code: "beachwalk", name: "Beachwalk" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-xl mx-auto">
        <p className="text-[26px] sm:text-3xl leading-[1.1] font-extrabold tracking-tight text-[#1B1B1B] mb-3">
          Pantau Antrean & Size
        </p>
        <p className="text-[15px] leading-relaxed text-[#666666] mb-9">
          Antrean fitting room dan tukar ukuran dari bilik.
        </p>

        <div className="space-y-4 mb-10">
          {STORES.map((s) => (
            <div key={s.code} className="bg-white border border-[#E0E0E0] p-5">
              <p className="font-bold text-[17px] leading-snug text-[#1B1B1B] mb-4">{s.name}</p>
              <div className="grid grid-cols-3 gap-2">
                <Link
                  href={`/g/${s.code}/antrean`}
                  className="flex items-center justify-center h-12 bg-[#D90000] text-white font-semibold text-sm tracking-wide text-center"
                >
                  Ambil Antrean
                </Link>
                <Link
                  href={`/g/${s.code}/status`}
                  className="flex items-center justify-center h-12 bg-white border border-[#1B1B1B] text-[#1B1B1B] font-semibold text-sm tracking-wide text-center"
                >
                  Status
                </Link>
                <Link
                  href={`/g/${s.code}/layar`}
                  className="flex items-center justify-center h-12 bg-white border border-[#1B1B1B] text-[#1B1B1B] font-semibold text-sm tracking-wide text-center"
                >
                  Layar
                </Link>
              </div>
            </div>
          ))}
        </div>

        <Link
          href="/login"
          className="inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B1B1B] underline underline-offset-4"
        >
          Masuk tim toko
        </Link>
      </div>
    </main>
  );
}