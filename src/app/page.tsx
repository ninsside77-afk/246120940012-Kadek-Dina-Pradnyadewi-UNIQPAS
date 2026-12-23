import Link from "next/link";

const STORES = [
  { code: "living-world", name: "Living World Denpasar" },
  { code: "icon-bali", name: "Icon Bali Mall" },
  { code: "beachwalk", name: "Beachwalk" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F5F5F5] p-6">
      <div className="max-w-xl mx-auto">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500 mb-1">
          Prototipe · Data simulasi
        </p>
        <h1 className="text-3xl font-bold text-[#14171F] mb-2">Smart Fitting Room</h1>
        <p className="text-gray-600 mb-8">
          Antrean virtual dan tiket tukar fitting room. Pilih gerai untuk mencoba.
        </p>

        <div className="space-y-3 mb-8">
          {STORES.map((s) => (
            <div key={s.code} className="bg-white rounded-[14px] border border-[#E1E4EA] p-4">
              <p className="font-medium text-[#14171F] mb-3">{s.name}</p>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <Link
                  href={`/g/${s.code}/antrean`}
                  className="flex items-center justify-center min-h-12 bg-[#D90000] text-white rounded-lg font-medium px-2 text-center"
                >
                  Ambil Antrean
                </Link>
                <Link
                  href={`/g/${s.code}/status`}
                  className="flex items-center justify-center min-h-12 border border-[#E1E4EA] rounded-lg font-medium px-2 text-center"
                >
                  Status
                </Link>
                <Link
                  href={`/g/${s.code}/layar`}
                  className="flex items-center justify-center min-h-12 border border-[#E1E4EA] rounded-lg font-medium px-2 text-center"
                >
                  Layar
                </Link>
              </div>
            </div>
          ))}
        </div>

        <Link
          href="/login"
          className="flex items-center justify-center min-h-12 w-full bg-[#14171F] text-white rounded-lg font-medium"
        >
          Masuk sebagai Staf / Runner / Manajer
        </Link>

        <p className="mt-6 text-xs text-gray-500">
          Akun demo: staf-lw@contoh.test, runner-lw@contoh.test, manajer@contoh.test · kata sandi demo1234
        </p>
      </div>
    </main>
  );
}
