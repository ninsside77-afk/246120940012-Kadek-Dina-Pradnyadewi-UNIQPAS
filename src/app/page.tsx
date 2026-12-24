import Link from "next/link";

const STORES = [
  { code: "living-world", name: "Living World Denpasar" },
  { code: "icon-bali", name: "Icon Bali Mall" },
  { code: "beachwalk", name: "Beachwalk" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-white p-4 sm:p-6">
      <div className="max-w-sm mx-auto">
        <p className="text-[20px] sm:text-xl leading-[1.1] font-extrabold tracking-tight text-[#1B1B1B] mb-2">
          Pantau Antrean & Size
        </p>
        <p className="text-[14px] leading-relaxed text-[#666666] mb-6">
          Antrean fitting room dan tukar ukuran dari bilik.
        </p>

        <div className="space-y-3 mb-8">
          {STORES.map((s) => (
            <div key={s.code} className="bg-white border border-[#E0E0E0] p-4">
              <p className="font-bold text-[15px] leading-snug text-[#1B1B1B] mb-3">{s.name}</p>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={`/g/${s.code}/antrean`}
                  className="col-span-2 w-full flex items-center justify-center h-11 bg-[#D90000] text-white text-[12px] font-semibold uppercase tracking-[0.1em] text-center"
                >
                  Ambil Antrean
                </Link>
                <Link
                  href={`/g/${s.code}/status`}
                  className="col-span-1 w-full flex items-center justify-center h-11 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[12px] font-semibold uppercase tracking-[0.1em] text-center"
                >
                  Status
                </Link>
                <Link
                  href={`/g/${s.code}/layar`}
                  className="col-span-1 w-full flex items-center justify-center h-11 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[12px] font-semibold uppercase tracking-[0.1em] text-center"
                >
                  Layar
                </Link>
              </div>
            </div>
          ))}
        </div>

        <Link
          href="/login"
          className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B1B1B] underline underline-offset-4"
        >
          Masuk tim toko
        </Link>
      </div>
    </main>
  );
}