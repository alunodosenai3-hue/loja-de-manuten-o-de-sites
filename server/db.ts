import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ContactMessage, Order, OrderItem, OrderStatus, StoreData } from '../src/types/store.ts';
import { createInitialSeedData } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'store.sqlite');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS store_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente',
    items_json TEXT NOT NULL,
    total_cents INTEGER NOT NULL DEFAULT 0,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

function parsePriceToCents(priceStr: string | undefined): number {
  if (!priceStr) return 0;
  const cleaned = priceStr.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(',', '.');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function getStoreData(): StoreData {
  const row = db.prepare('SELECT data_json FROM store_state WHERE id = 1').get() as { data_json: string } | undefined;
  let parsed: StoreData;
  if (!row) {
    parsed = createInitialSeedData();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO store_state (id, data_json, updated_at) VALUES (1, ?, ?)').run(JSON.stringify(parsed), now);
  } else {
    parsed = JSON.parse(row.data_json) as StoreData;
  }

  // Ensure priceCents and stock fields exist for preview parity with Redis
  parsed.products = (parsed.products || []).map((p) => ({
    ...p,
    priceCents:
      typeof p.priceCents === 'number' && Number.isFinite(p.priceCents) && p.priceCents >= 0
        ? Math.round(p.priceCents)
        : parsePriceToCents(p.price),
    stock:
      typeof p.stock === 'number' && Number.isFinite(p.stock) && p.stock >= 0
        ? Math.round(p.stock)
        : 10,
  }));

  return parsed;
}

export function saveStoreData(nextData: StoreData): StoreData {
  const now = new Date().toISOString();
  const payload = JSON.stringify(nextData);
  db.prepare(`
    INSERT INTO store_state (id, data_json, updated_at)
    VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at
  `).run(payload, now);
  return nextData;
}

export function getAdminUserCount(): number {
  const row = db.prepare('SELECT COUNT(*) as total FROM admin_users').get() as { total: number };
  return row.total;
}

export function getAdminUserByUsername(usernameLower: string): { id: number; username: string; password_hash: string } | undefined {
  return db
    .prepare('SELECT id, username, password_hash FROM admin_users WHERE lower(username) = ?')
    .get(usernameLower) as { id: number; username: string; password_hash: string } | undefined;
}

export function createInitialAdminUser(username: string, passwordHash: string): boolean {
  const count = getAdminUserCount();
  if (count > 0) return false;
  const now = new Date().toISOString();
  db.prepare('INSERT INTO admin_users (username, password_hash, created_at) VALUES (?, ?, ?)').run(
    username.trim(),
    passwordHash,
    now,
  );
  return true;
}

export function updateAdminPassword(usernameLower: string, newPasswordHash: string): boolean {
  const result = db
    .prepare('UPDATE admin_users SET password_hash = ? WHERE lower(username) = ?')
    .run(newPasswordHash, usernameLower);
  return result.changes > 0;
}

export function saveContactMessage(msg: Omit<ContactMessage, 'read'>): ContactMessage {
  db.prepare(
    'INSERT INTO contact_messages (id, name, email, phone, subject, message, created_at, is_read) VALUES (?, ?, ?, ?, ?, ?, ?, 0)',
  ).run(msg.id, msg.name, msg.email, msg.phone, msg.subject, msg.message, msg.createdAt);
  return { ...msg, read: false };
}

export function listContactMessages(): ContactMessage[] {
  const rows = db
    .prepare('SELECT id, name, email, phone, subject, message, created_at, is_read FROM contact_messages ORDER BY created_at DESC LIMIT 100')
    .all() as Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
    created_at: string;
    is_read: number;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    subject: r.subject,
    message: r.message,
    createdAt: r.created_at,
    read: r.is_read === 1,
  }));
}

export function markContactMessageRead(id: string, read: boolean): boolean {
  const result = db.prepare('UPDATE contact_messages SET is_read = ? WHERE id = ?').run(read ? 1 : 0, id);
  return result.changes > 0;
}

export function deleteContactMessage(id: string): boolean {
  const result = db.prepare('DELETE FROM contact_messages WHERE id = ?').run(id);
  return result.changes > 0;
}

export function createOrderSqlite(input: {
  items: Array<{ productId: string; quantity: number }>;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
}): { ok: true; order: Order } | { ok: false; status: number; error: string } {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const store = getStoreData();
    const aggregated = new Map<string, number>();
    for (const entry of input.items) {
      aggregated.set(entry.productId, (aggregated.get(entry.productId) || 0) + entry.quantity);
    }

    const resolvedItems: OrderItem[] = [];
    let totalCents = 0;

    for (const [productId, qty] of aggregated.entries()) {
      const prod = store.products.find((p) => p.id === productId);
      if (!prod) {
        db.exec('ROLLBACK;');
        return { ok: false, status: 404, error: `Produto não encontrado: ${productId}` };
      }
      if (!prod.active) {
        db.exec('ROLLBACK;');
        return { ok: false, status: 400, error: `Produto indisponível no momento: ${prod.name}` };
      }
      const stock = typeof prod.stock === 'number' ? prod.stock : 0;
      if (stock < qty) {
        db.exec('ROLLBACK;');
        return {
          ok: false,
          status: 409,
          error: `Estoque insuficiente para ${prod.name} (disponível: ${stock}).`,
        };
      }
      const unitPriceCents = typeof prod.priceCents === 'number' && prod.priceCents >= 0 ? prod.priceCents : 0;
      const subtotalCents = unitPriceCents * qty;
      totalCents += subtotalCents;
      resolvedItems.push({
        productId: prod.id,
        productName: prod.name,
        slug: prod.slug,
        quantity: qty,
        unitPriceCents,
        subtotalCents,
      });
    }

    const nextProducts = store.products.map((p) => {
      const dec = aggregated.get(p.id);
      if (!dec) return p;
      return { ...p, stock: Math.max(0, (p.stock ?? 0) - dec) };
    });

    const now = new Date().toISOString();
    const order: Order = {
      id: `ord-${crypto.randomUUID()}`,
      code: `ESD-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      status: 'pendente',
      items: resolvedItems,
      totalCents,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };

    saveStoreData({ ...store, products: nextProducts });
    db.prepare(`
      INSERT INTO orders (id, code, status, items_json, total_cents, customer_name, customer_email, customer_phone, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      order.id,
      order.code,
      order.status,
      JSON.stringify(order.items),
      order.totalCents,
      order.customerName,
      order.customerEmail,
      order.customerPhone,
      order.notes,
      order.createdAt,
      order.updatedAt,
    );

    db.exec('COMMIT;');
    return { ok: true, order };
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Ignore rollback error
    }
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : 'Erro ao registrar pedido.',
    };
  }
}

export function listOrdersSqlite(limit = 100): Order[] {
  const rows = db
    .prepare(
      'SELECT id, code, status, items_json, total_cents, customer_name, customer_email, customer_phone, notes, created_at, updated_at FROM orders ORDER BY created_at DESC LIMIT ?',
    )
    .all(limit) as Array<{
    id: string;
    code: string;
    status: string;
    items_json: string;
    total_cents: number;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    notes: string;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    status: (r.status === 'confirmado' || r.status === 'cancelado' ? r.status : 'pendente') as OrderStatus,
    items: JSON.parse(r.items_json) as OrderItem[],
    totalCents: r.total_cents,
    customerName: r.customer_name,
    customerEmail: r.customer_email,
    customerPhone: r.customer_phone,
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function updateOrderStatusSqlite(id: string, status: OrderStatus): Order | null {
  const now = new Date().toISOString();
  const result = db
    .prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?')
    .run(status, now, id);
  if (result.changes === 0) return null;
  const rows = listOrdersSqlite(100);
  return rows.find((o) => o.id === id) || null;
}

export function deleteOrderSqlite(id: string): boolean {
  const result = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  return result.changes > 0;
}

export function deleteCategorySqlite(
  categoryId: string,
  mode: 'move' | 'delete',
  targetCategoryId?: string,
):
  | { ok: true; store: StoreData; movedCount: number; deletedProductsCount: number }
  | { ok: false; status: number; error: string } {
  const current = getStoreData();
  const exists = current.categories.some((c) => c.id === categoryId);
  if (!exists) {
    return { ok: false, status: 404, error: 'Categoria não encontrada.' };
  }
  const linked = current.products.filter((p) => p.categoryId === categoryId);
  const remainingCategories = current.categories.filter((c) => c.id !== categoryId);

  if (linked.length > 0 && mode === 'move') {
    if (!targetCategoryId || targetCategoryId === categoryId) {
      return { ok: false, status: 400, error: 'Escolha uma categoria de destino válida.' };
    }
    if (!remainingCategories.some((c) => c.id === targetCategoryId)) {
      return { ok: false, status: 404, error: 'Categoria de destino não encontrada.' };
    }
  }

  const nextProducts =
    mode === 'move'
      ? current.products.map((p) =>
          p.categoryId === categoryId ? { ...p, categoryId: targetCategoryId! } : p,
        )
      : current.products.filter((p) => p.categoryId !== categoryId);

  const saved = saveStoreData({
    ...current,
    categories: remainingCategories,
    products: nextProducts,
  });

  return {
    ok: true,
    store: saved,
    movedCount: mode === 'move' ? linked.length : 0,
    deletedProductsCount: mode === 'delete' ? linked.length : 0,
  };
}

