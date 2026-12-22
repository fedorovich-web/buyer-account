import type { DatabaseSync } from 'node:sqlite';

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT NOT NULL UNIQUE,
      processing_status TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'RUB',
      payer_name TEXT NOT NULL,
      payer_inn TEXT NOT NULL,
      payer_kpp TEXT NOT NULL,
      payer_address TEXT NOT NULL,
      payer_email TEXT NOT NULL,
      payer_is_fictional INTEGER NOT NULL DEFAULT 1,
      payer_note TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      supplier_note TEXT NOT NULL,
      processing_note TEXT NOT NULL,
      created_at_label TEXT NOT NULL,
      updated_at_label TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      client_name TEXT NOT NULL,
      supplier_name TEXT,
      supplier_sku TEXT,
      quantity INTEGER NOT NULL,
      unit TEXT NOT NULL,
      unit_price_kopecks INTEGER,
      line_total_kopecks INTEGER,
      shipping_eta TEXT,
      status TEXT NOT NULL CHECK (status IN ('matched', 'pending')),
      UNIQUE(order_id, line_no)
    );

    CREATE TABLE IF NOT EXISTS order_invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      invoice_number TEXT NOT NULL UNIQUE,
      filename TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      is_training INTEGER NOT NULL DEFAULT 1,
      note TEXT NOT NULL,
      download_count INTEGER NOT NULL DEFAULT 0,
      issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      occurred_at_label TEXT NOT NULL,
      actor TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT,
      tone TEXT NOT NULL CHECK (tone IN ('neutral', 'info', 'warning', 'success')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_events_order_id ON order_events(order_id);
  `);
}
