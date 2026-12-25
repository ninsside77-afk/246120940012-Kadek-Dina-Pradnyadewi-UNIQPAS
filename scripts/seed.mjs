// Skrip seed Smart Fitting Room (simulasi).
// Jalankan: npm run db:seed  (setara: node --env-file=.env scripts/seed.mjs)
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, scryptSync } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// 2) Util
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}
const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[randInt(0, arr.length - 1)];

const STORES = [
  { code: "living-world", name: "Uniqlo Living World Denpasar", city: "Denpasar", rooms: 6 },
  { code: "icon-bali", name: "Uniqlo Icon Bali Mall", city: "Denpasar", rooms: 9 },
  { code: "beachwalk", name: "Uniqlo Beachwalk", city: "Kuta", rooms: 12 },
];
const PRODUCTS = [
  "Kemeja flanel", "Celana chino", "Kaus katun", "Jaket ringan",
  "Kardigan", "Rok plisket", "Kemeja oxford", "Celana jogger",
  "Blus lengan panjang", "Kaos polo", "Jaket bomber", "Dress midi",
  "Celana pendek", "Sweater rajut", "Kemeja denim", "Rompi puffer",
];
const RACKS = ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "D1", "D2", "D3", "D4"];
const SIZES = ["S", "M", "L", "XL"];
const COLORS = ["Hitam", "Putih", "Navy", "Abu", "Biru", "Krem"];

const TICKET_COLUMNS = [
  "store_id", "room_id", "number", "status", "source", "device_token", "item_count",
  "created_at", "called_at", "entered_at", "finished_at",
];
const SWAP_COLUMNS = [
  "ticket_id", "product_id", "to_product_id", "from_size", "to_size", "to_color", "note",
  "runner_id", "status", "requested_at", "picked_at", "delivered_at",
];

// 3) Riwayat 7 hari (simulasi) + antrean aktif hari ini
function jakartaDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(date);
}
function jakartaDateTime(dateKey, minutesFromMidnight) {
  const total = Math.min(minutesFromMidnight, 23 * 60 + 55);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return new Date(`${dateKey}T${hh}:${mm}:00+07:00`);
}

function isPeak(minute) {
  return (minute >= 12 * 60 && minute < 14 * 60) || (minute >= 17 * 60 && minute < 20 * 60);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL belum diatur. Salin .env.example ke .env lalu isi DATABASE_URL Postgres.");
    process.exit(1);
  }

  const sql = neon(databaseUrl);
  const db = drizzle(sql);

  // 1) Jalankan migrasi Postgres yang dihasilkan drizzle-kit (idempoten)
  await migrate(db, { migrationsFolder: path.join(root, "drizzle") });

  // Database hanya diisi jika benar-benar kosong; seed tidak pernah menghapus data.
  const existing = await sql`
    SELECT (
      EXISTS (SELECT 1 FROM stores)
      OR EXISTS (SELECT 1 FROM rooms)
      OR EXISTS (SELECT 1 FROM users)
      OR EXISTS (SELECT 1 FROM settings)
      OR EXISTS (SELECT 1 FROM products)
      OR EXISTS (SELECT 1 FROM queue_tickets)
      OR EXISTS (SELECT 1 FROM swap_requests)
    ) AS has_data
  `;
  if (existing[0].has_data) {
    console.log("Database sudah berisi data. Seed dilewati (tidak ada data yang dihapus).");
    return;
  }

  // Insert massal dengan query berparameter
  async function insertMany(table, columns, rows, returning = "") {
    if (rows.length === 0) return [];
    const params = [];
    const tuples = rows.map((row) => {
      const cells = row.map((value) => {
        params.push(value);
        return `$${params.length}`;
      });
      return `(${cells.join(", ")})`;
    });
    const text =
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${tuples.join(", ")}` +
      (returning ? ` RETURNING ${returning}` : "");
    return sql.query(text, params);
  }

  // Kata sandi dari environment; default demo1234
  const managerPassword = process.env.SEED_MANAGER_PASSWORD || "demo1234";
  const staffPassword = process.env.SEED_STAFF_PASSWORD || "demo1234";
  const managerHash = hashPassword(managerPassword);
  const staffHash = hashPassword(staffPassword);

  // Gerai
  const storeRows = await insertMany(
    "stores",
    ["code", "name", "city"],
    STORES.map((s) => [s.code, s.name, s.city]),
    "id, code"
  );
  const storeIds = {}; // code -> id
  for (const row of storeRows) storeIds[row.code] = row.id;

  // Pengaturan awal tiap gerai
  await insertMany(
    "settings",
    ["store_id", "max_items_per_session", "avg_session_minutes", "no_show_minutes", "ticket_alert_threshold"],
    STORES.map((s) => [storeIds[s.code], 3, 8, 10, 5])
  );

  // Bilik
  const roomValues = [];
  for (const s of STORES) {
    const sid = storeIds[s.code];
    for (let i = 1; i <= s.rooms; i++) {
      roomValues.push([sid, String(i), "available"]);
    }
  }
  const roomRows = await insertMany("rooms", ["store_id", "code", "status"], roomValues, "id, store_id, code");
  const roomIds = {}; // code -> [room ids berurutan 1..n]
  for (const s of STORES) {
    const sid = storeIds[s.code];
    roomIds[s.code] = roomRows
      .filter((r) => r.store_id === sid)
      .sort((a, b) => Number(a.code) - Number(b.code))
      .map((r) => r.id);
  }

  // Akun demo: staf & runner tiap gerai + manajer
  const userValues = [];
  for (const s of STORES) {
    const sid = storeIds[s.code];
    const short = s.code === "living-world" ? "lw" : s.code === "icon-bali" ? "ib" : "bw";
    userValues.push([`Staf ${s.name}`, `staf-${short}@contoh.test`, staffHash, "staff", sid, 1]);
    userValues.push([`Runner ${s.name}`, `runner-${short}@contoh.test`, staffHash, "runner", sid, 1]);
  }
  userValues.push(["Manajer Simulasi", "manajer@contoh.test", managerHash, "manager", null, 1]);
  const userRows = await insertMany(
    "users",
    ["name", "email", "password_hash", "role", "store_id", "is_active"],
    userValues,
    "id, role, store_id"
  );
  const runnerIds = {}; // code -> [user ids]
  for (const s of STORES) {
    const sid = storeIds[s.code];
    runnerIds[s.code] = userRows
      .filter((u) => u.role === "runner" && u.store_id === sid)
      .map((u) => u.id);
  }

  // Produk
  const productRows = await insertMany(
    "products",
    ["name", "category", "rack_location"],
    PRODUCTS.map((name, i) => [name, i % 2 === 0 ? "Atasan" : "Bawahan", RACKS[i]]),
    "id"
  );
  const productIds = productRows.map((r) => r.id).sort((a, b) => a - b);

  // Riwayat 7 hari ke belakang
  for (const s of STORES) {
    const sid = storeIds[s.code];
    const roomsList = roomIds[s.code];

    for (let d = 7; d >= 1; d--) {
      const dt = new Date(Date.now() - d * 24 * 60 * 60 * 1000);
      const dateKey = jakartaDateKey(dt);
      const weekday = new Date(`${dateKey}T12:00:00+07:00`).getDay(); // 0=Min, 6=Sab
      const isWeekend = weekday === 0 || weekday === 6;
      const count = Math.round(rand(20, 28) * (isWeekend ? 1.5 : 1));

      let seq = 1;
      const created = [];
      while (created.length < count) {
        // pilih jam dengan kepadatan lebih tinggi di jam sibuk
        const hour = randInt(10, 20);
        let minute;
        if (hour === 12 || hour === 13 || (hour >= 17 && hour < 20)) {
          if (Math.random() > 0.75) continue; // kepadatan tinggi
          minute = hour * 60 + randInt(0, 59);
        } else {
          if (Math.random() > 0.35) continue; // lebih sepi
          minute = hour * 60 + randInt(0, 59);
        }
        created.push(minute);
      }
      created.sort((a, b) => a - b);

      const ticketValues = [];
      const swapSpecs = [];

      created.forEach((minute, idx) => {
        const number = `A-${String(seq++).padStart(3, "0")}`;
        const createdAt = jakartaDateTime(dateKey, minute);
        const peak = isPeak(minute);
        const waitMin = peak ? rand(4, 5.5) : rand(0.3, 0.9);
        const calledAt = new Date(createdAt.getTime() + waitMin * 60000);
        const roomId = roomsList[idx % roomsList.length];
        const token = `seed-hist-${d}-${s.code}-${idx}`;

        const roll = Math.random();
        if (roll < 0.05) {
          // cancelled
          ticketValues.push([
            sid, null, number, "cancelled", "self", token, 0,
            createdAt.toISOString(), null, null, null,
          ]);
          return;
        }
        if (roll < 0.09) {
          // no_show
          ticketValues.push([
            sid, roomId, number, "no_show", "self", token, 0,
            createdAt.toISOString(), calledAt.toISOString(), null, null,
          ]);
          return;
        }

        const enteredAt = new Date(calledAt.getTime() + rand(0.5, 1.5) * 60000);
        const sessionMin = rand(5, 11); // rata-rata ~8 menit
        const finishedAt = new Date(enteredAt.getTime() + sessionMin * 60000);
        const itemCount = randInt(1, 3);
        ticketValues.push([
          sid, roomId, number, "done", "self", token, itemCount,
          createdAt.toISOString(), calledAt.toISOString(), enteredAt.toISOString(), finishedAt.toISOString(),
        ]);

        // ~sepertiga sesi punya tiket tukar
        if (Math.random() < 0.34) {
          const requestedAt = new Date(enteredAt.getTime() + rand(1, 2) * 60000);
          const prod = pick(productIds);
          const swapRoll = Math.random();
          let status = "delivered";
          let pickedAt = new Date(requestedAt.getTime() + rand(1, 2) * 60000);
          let deliveredAt = new Date(requestedAt.getTime() + rand(3, 8) * 60000);
          if (swapRoll < 0.08) {
            status = "unavailable";
            deliveredAt = null;
          } else if (swapRoll < 0.16) {
            status = "cancelled";
            pickedAt = null;
            deliveredAt = null;
          }
          swapSpecs.push({
            token,
            values: [
              prod, null, pick(SIZES), pick(SIZES), pick(COLORS), null,
              pick(runnerIds[s.code]), status,
              requestedAt.toISOString(),
              pickedAt ? pickedAt.toISOString() : null,
              deliveredAt ? deliveredAt.toISOString() : null,
            ],
          });
        }
      });

      const insertedTickets = await insertMany(
        "queue_tickets",
        TICKET_COLUMNS,
        ticketValues,
        "id, device_token"
      );
      const ticketIdByToken = new Map(insertedTickets.map((t) => [t.device_token, t.id]));
      const swapValues = swapSpecs.map((spec) => [ticketIdByToken.get(spec.token), ...spec.values]);
      await insertMany("swap_requests", SWAP_COLUMNS, swapValues);
    }
  }

  // Antrean aktif hari ini untuk demo
  const now = new Date();
  for (const s of STORES) {
    const sid = storeIds[s.code];
    const roomsList = roomIds[s.code];
    const waitingCount = s.code === "living-world" ? 5 : 3;
    let seq = 1;
    const ticketValues = [];

    // satu tiket sedang dipanggil di gerai living-world untuk layar antrean
    if (s.code === "living-world") {
      const calledAt = new Date(now.getTime() - 2 * 60000);
      ticketValues.push([
        sid, roomsList[0], `A-${String(seq++).padStart(3, "0")}`, "called", "staff", null, 0,
        new Date(now.getTime() - 12 * 60000).toISOString(), calledAt.toISOString(), null, null,
      ]);

      // contoh tiket in_room dengan tiket tukar berstatus requested (untuk demo halaman runner)
      ticketValues.push([
        sid, roomsList[1], `A-${String(seq++).padStart(3, "0")}`, "in_room", "staff", null, 2,
        new Date(now.getTime() - 20 * 60000).toISOString(),
        new Date(now.getTime() - 10 * 60000).toISOString(),
        new Date(now.getTime() - 8 * 60000).toISOString(),
        null,
      ]);
    }

    for (let i = 0; i < waitingCount; i++) {
      const number = `A-${String(seq++).padStart(3, "0")}`;
      const created = new Date(now.getTime() - (waitingCount - i) * 3 * 60000);
      ticketValues.push([sid, null, number, "waiting", "staff", null, 0, created.toISOString(), null, null, null]);
    }
    // beberapa riwayat selesai hari ini untuk dashboard
    for (let i = 0; i < 4; i++) {
      const room = roomsList[(i + 1) % roomsList.length];
      const created = new Date(now.getTime() - (60 + i * 15) * 60000);
      const called = new Date(created.getTime() + (i % 2 === 0 ? 4 : 1) * 60000);
      const entered = new Date(called.getTime() + 60000);
      const finished = new Date(entered.getTime() + 8 * 60000);
      ticketValues.push([
        sid, room, `A-${String(seq++).padStart(3, "0")}`, "done", "self", `seed-today-${s.code}-${i}`, randInt(1, 3),
        created.toISOString(), called.toISOString(), entered.toISOString(), finished.toISOString(),
      ]);
    }

    const inserted = await insertMany("queue_tickets", TICKET_COLUMNS, ticketValues, "id, number");

    if (s.code === "living-world") {
      await sql`UPDATE rooms SET status = 'occupied' WHERE id = ${roomsList[0]}`;
      await sql`UPDATE rooms SET status = 'occupied' WHERE id = ${roomsList[1]}`;

      const inRoom = inserted.find((t) => t.number === "A-002");
      await insertMany(
        "swap_requests",
        SWAP_COLUMNS,
        [[
          inRoom.id, productIds[0], null, "M", "L", "Navy", null,
          null, "requested",
          new Date(now.getTime() - 5 * 60000).toISOString(), null, null,
        ]]
      );
    }
  }

  console.log("Migrasi & seed selesai.");
  console.log("Database: Neon Postgres (DATABASE_URL dari .env)");
  console.log("Akun demo: manajer@contoh.test, staf-lw@contoh.test, runner-lw@contoh.test, staf-ib@contoh.test, runner-ib@contoh.test");
  console.log("Kata sandi akun demo mengikuti SEED_MANAGER_PASSWORD / SEED_STAFF_PASSWORD (default demo1234).");
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  // Jangan pernah mencetak nilai DATABASE_URL bila muncul di pesan error
  console.error("Seed gagal:", message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[DATABASE_URL]"));
  process.exit(1);
});
