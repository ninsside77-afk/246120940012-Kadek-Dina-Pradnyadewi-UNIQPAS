import { sql } from "drizzle-orm";
import { integer, pgTable, serial, text, uniqueIndex } from "drizzle-orm/pg-core";

// Default waktu dalam format ISO UTC (kolom tanggal disimpan sebagai teks)
const isoNow = () =>
  sql`to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

// Stores (toko)
export const stores = pgTable("stores", {
  id: serial("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  city: text("city"),
});

// Rooms (bilik fitting room)
// code = nomor bilik (angka 1..12), unik per gerai
export const rooms = pgTable(
  "rooms",
  {
    id: serial("id").primaryKey(),
    storeId: integer("store_id")
      .notNull()
      .references(() => stores.id),
    code: text("code").notNull(),
    status: text("status").default("available"), // available, occupied, closed
  },
  (table) => [uniqueIndex("rooms_store_code_unique").on(table.storeId, table.code)]
);

// Users (staf, runner, manajer)
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(), // staff, runner, manager
  storeId: integer("store_id").references(() => stores.id),
  isActive: integer("is_active").default(1),
});

// Settings (pengaturan per toko)
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .notNull()
    .references(() => stores.id),
  maxItemsPerSession: integer("max_items_per_session").default(3),
  avgSessionMinutes: integer("avg_session_minutes").default(8),
  noShowMinutes: integer("no_show_minutes").default(10),
  ticketAlertThreshold: integer("ticket_alert_threshold").default(5),
});

// Queue tickets (nomor antrean)
export const queueTickets = pgTable("queue_tickets", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .notNull()
    .references(() => stores.id),
  roomId: integer("room_id").references(() => rooms.id),
  number: text("number").notNull(), // A-001 format
  status: text("status").default("waiting"), // waiting, called, in_room, done, no_show, cancelled
  source: text("source").default("self"), // self, staff
  deviceToken: text("device_token"),
  itemCount: integer("item_count").default(0),
  createdAt: text("created_at").default(isoNow()),
  calledAt: text("called_at"),
  enteredAt: text("entered_at"),
  finishedAt: text("finished_at"),
});

// Products
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category"),
  rackLocation: text("rack_location"),
});

// Swap requests (tukar barang)
export const swapRequests = pgTable("swap_requests", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id")
    .notNull()
    .references(() => queueTickets.id),
  productId: integer("product_id").references(() => products.id),
  toProductId: integer("to_product_id").references(() => products.id),
  fromSize: text("from_size"),
  toSize: text("to_size"),
  toColor: text("to_color"),
  note: text("note"),
  runnerId: integer("runner_id").references(() => users.id),
  status: text("status").default("requested"), // requested, picked, delivered, unavailable, cancelled
  requestedAt: text("requested_at").default(isoNow()),
  pickedAt: text("picked_at"),
  deliveredAt: text("delivered_at"),
});
