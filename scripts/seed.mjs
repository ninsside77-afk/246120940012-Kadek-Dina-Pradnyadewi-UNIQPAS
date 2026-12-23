// Skrip seed Smart Fitting Room (simulasi). Jalankan ulang: npm run db:seed
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, scryptSync } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const dbFile = path.join(root, "dev.db");

if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
const db = new Database(dbFile);
db.pragma("journal_mode = WAL");

// 1) Jalankan migrasi SQL yang dihasilkan drizzle-kit
const migDir = path.join(root, "drizzle");
const sqlFiles = fs
  .readdirSync(migDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();
for (const f of sqlFiles) {
  const content = fs.readFileSync(path.join(migDir, f), "utf8");
  for (const stmt of content.split("--> statement-breakpoint")) {
    const s = stmt.trim();
    if (s) db.exec(s);
  }
}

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
const PASSWORD = "demo1234";

const insertStore = db.prepare("INSERT INTO stores (code, name, city) VALUES (?, ?, ?)");
const insertRoom = db.prepare("INSERT INTO rooms (store_id, code, status) VALUES (?, ?, ?)");
const insertUser = db.prepare(
  "INSERT INTO users (name, email, password_hash, role, store_id, is_active) VALUES (?, ?, ?, ?, ?, 1)"
);
const insertSettings = db.prepare(
  "INSERT INTO settings (store_id, max_items_per_session, avg_session_minutes, no_show_minutes, ticket_alert_threshold) VALUES (?, 3, 8, 10, 5)"
);
const insertProduct = db.prepare("INSERT INTO products (name, category, rack_location) VALUES (?, ?, ?)");
const insertTicket = db.prepare(
  `INSERT INTO queue_tickets
   (store_id, room_id, number, status, source, device_token, item_count, created_at, called_at, entered_at, finished_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);
const insertSwap = db.prepare(
  `INSERT INTO swap_requests
   (ticket_id, product_id, to_product_id, from_size, to_size, to_color, note, runner_id, status, requested_at, picked_at, delivered_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

const pwdHash = hashPassword(PASSWORD);
const storeIds = {}; // code -> id
const roomIds = {}; // code -> [room ids]
const runnerIds = {}; // code -> [user ids]

db.transaction(() => {
  for (const s of STORES) {
    const info = insertStore.run(s.code, s.name, s.city);
    const sid = Number(info.lastInsertRowid);
    storeIds[s.code] = sid;
    insertSettings.run(sid);

    const short = s.code === "living-world" ? "lw" : s.code === "icon-bali" ? "ib" : "bw";
    insertUser.run(`Staf ${s.name}`, `staf-${short}@contoh.test`, pwdHash, "staff", sid);
    const runner = insertUser.run(`Runner ${s.name}`, `runner-${short}@contoh.test`, pwdHash, "runner", sid);
    runnerIds[s.code] = [Number(runner.lastInsertRowid)];

    roomIds[s.code] = [];
    for (let i = 1; i <= s.rooms; i++) {
      const r = insertRoom.run(sid, String(i), "available");
      roomIds[s.code].push(Number(r.lastInsertRowid));
    }
  }
  insertUser.run("Manajer Simulasi", "manajer@contoh.test", pwdHash, "manager", null);

  PRODUCTS.forEach((name, i) => {
    insertProduct.run(name, i % 2 === 0 ? "Atasan" : "Bawahan", RACKS[i]);
  });
})();

const productIds = db.prepare("SELECT id FROM products").all().map((r) => r.id);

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

db.transaction(() => {
  for (const s of STORES) {
    const sid = storeIds[s.code];
    const roomsList = roomIds[s.code];

    // Riwayat 7 hari ke belakang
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

      created.forEach((minute, idx) => {
        const number = `A-${String(seq++).padStart(3, "0")}`;
        const createdAt = jakartaDateTime(dateKey, minute);
        const peak = isPeak(minute);
        const waitMin = peak ? rand(4, 5.5) : rand(0.3, 0.9);
        const calledAt = new Date(createdAt.getTime() + waitMin * 60000);
        const roomId = roomsList[idx % roomsList.length];

        const roll = Math.random();
        if (roll < 0.05) {
          // cancelled
          insertTicket.run(sid, null, number, "cancelled", "self", `seed-hist-${d}-${s.code}-${idx}`, 0,
            createdAt.toISOString(), null, null, null);
          return;
        }
        if (roll < 0.09) {
          // no_show
          insertTicket.run(sid, roomId, number, "no_show", "self", `seed-hist-${d}-${s.code}-${idx}`, 0,
            createdAt.toISOString(), calledAt.toISOString(), null, null);
          return;
        }

        const enteredAt = new Date(calledAt.getTime() + rand(0.5, 1.5) * 60000);
        const sessionMin = rand(5, 11); // rata-rata ~8 menit
        const finishedAt = new Date(enteredAt.getTime() + sessionMin * 60000);
        const itemCount = randInt(1, 3);
        const t = insertTicket.run(sid, roomId, number, "done", "self", `seed-hist-${d}-${s.code}-${idx}`, itemCount,
          createdAt.toISOString(), calledAt.toISOString(), enteredAt.toISOString(), finishedAt.toISOString());
        const ticketId = Number(t.lastInsertRowid);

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
          insertSwap.run(
            ticketId, prod, null, pick(SIZES), pick(SIZES), pick(COLORS), null,
            pick(runnerIds[s.code]), status,
            requestedAt.toISOString(),
            pickedAt ? pickedAt.toISOString() : null,
            deliveredAt ? deliveredAt.toISOString() : null
          );
        }
      });
    }
  }
})();

// 4) Antrean aktif hari ini untuk demo
db.transaction(() => {
  const now = new Date();
  const todayKey = jakartaDateKey(now);
  for (const s of STORES) {
    const sid = storeIds[s.code];
    const roomsList = roomIds[s.code];
    const waitingCount = s.code === "living-world" ? 5 : 3;
    let seq = 1;

    // satu tiket sedang dipanggil di gerai living-world untuk layar antrean
    if (s.code === "living-world") {
      const calledAt = new Date(now.getTime() - 2 * 60000);
      insertTicket.run(sid, roomsList[0], `A-${String(seq++).padStart(3, "0")}`, "called", "staff", null, 0,
        new Date(now.getTime() - 12 * 60000).toISOString(), calledAt.toISOString(), null, null);
      db.prepare("UPDATE rooms SET status = 'occupied' WHERE id = ?").run(roomsList[0]);

      // contoh tiket in_room dengan tiket tukar berstatus requested (untuk demo halaman runner)
      const inRoom = insertTicket.run(
        sid, roomsList[1], `A-${String(seq++).padStart(3, "0")}`, "in_room", "staff", null, 2,
        new Date(now.getTime() - 20 * 60000).toISOString(),
        new Date(now.getTime() - 10 * 60000).toISOString(),
        new Date(now.getTime() - 8 * 60000).toISOString(),
        null
      );
      db.prepare("UPDATE rooms SET status = 'occupied' WHERE id = ?").run(roomsList[1]);
      insertSwap.run(
        Number(inRoom.lastInsertRowid), productIds[0], null, "M", "L", "Navy", null,
        null, "requested",
        new Date(now.getTime() - 5 * 60000).toISOString(), null, null
      );
    }

    for (let i = 0; i < waitingCount; i++) {
      const number = `A-${String(seq++).padStart(3, "0")}`;
      const created = new Date(now.getTime() - (waitingCount - i) * 3 * 60000);
      insertTicket.run(sid, null, number, "waiting", "staff", null, 0, created.toISOString(), null, null, null);
    }
    // beberapa riwayat selesai hari ini untuk dashboard
    for (let i = 0; i < 4; i++) {
      const room = roomsList[(i + 1) % roomsList.length];
      const created = new Date(now.getTime() - (60 + i * 15) * 60000);
      const called = new Date(created.getTime() + (i % 2 === 0 ? 4 : 1) * 60000);
      const entered = new Date(called.getTime() + 60000);
      const finished = new Date(entered.getTime() + 8 * 60000);
      insertTicket.run(sid, room, `A-${String(seq++).padStart(3, "0")}`, "done", "self", `seed-today-${s.code}-${i}`, randInt(1, 3),
        created.toISOString(), called.toISOString(), entered.toISOString(), finished.toISOString());
    }
  }
  return todayKey;
})();

console.log("Migrasi & seed selesai.");
console.log("Database:", dbFile);
console.log("Akun demo: manajer@contoh.test, staf-lw@contoh.test, runner-lw@contoh.test, staf-ib@contoh.test, runner-ib@contoh.test (password: demo1234)");
db.close();
