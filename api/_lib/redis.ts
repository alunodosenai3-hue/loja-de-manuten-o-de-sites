import crypto from 'node:crypto';
import { Redis } from '@upstash/redis';
import type { ContactMessage, Order, OrderItem, OrderStatus, Product, StoreData } from '../../src/types/store.js';
import { createInitialSeedData } from '../../server/seed.js';
import { DEFAULT_SITE_TEXTS } from '../../src/utils/siteTexts.js';
import { formatCentsToPriceString, parsePriceToCents, slugifyText } from './schemas.js';

export const REDIS_KEYS = {
  storeState: 'store:state',
  productsHash: 'store:products',
  productsOrder: 'store:products:order',
  stockHash: 'store:stock',
  ordersList: 'store:orders:ids',
  orderPrefix: 'store:order:',
  messagesList: 'store:messages:ids',
  messagePrefix: 'store:message:',
} as const;

let cachedRedis: Redis | null = null;

export function getRedis(): Redis {
  if (!cachedRedis) {
    // Redis.fromEnv() reads UPSTASH_REDIS_REST_URL/TOKEN or KV_REST_API_URL/TOKEN natively.
    cachedRedis = Redis.fromEnv();
  }
  return cachedRedis;
}

/**
 * Atomic Lua script:
 * - Validates every requested product exists, is active, and has enough stock
 * - Calculates unit prices and total STRICTLY on the server from Redis hashes
 * - Decrements stock atomically for all items (all-or-nothing, zero overselling)
 * - Persists the order JSON with status "pendente" and pushes its ID to ordersList
 *
 * KEYS:
 *   KEYS[1] = store:products (hash: productId -> JSON)
 *   KEYS[2] = store:stock (hash: productId -> integer stock)
 *   KEYS[3] = store:orders:ids (list of orderIds, newest first)
 *   KEYS[4] = store:order:<orderId> (string JSON)
 *
 * ARGV:
 *   ARGV[1] = orderId
 *   ARGV[2] = orderCode
 *   ARGV[3] = customerName
 *   ARGV[4] = customerEmail
 *   ARGV[5] = customerPhone
 *   ARGV[6] = notes
 *   ARGV[7] = createdAt ISO string
 *   ARGV[8] = items JSON array [{ productId, quantity }]
 */
const CREATE_ORDER_LUA = `
local productsKey = KEYS[1]
local stockKey = KEYS[2]
local ordersListKey = KEYS[3]
local orderKey = KEYS[4]

local orderId = ARGV[1]
local orderCode = ARGV[2]
local customerName = ARGV[3]
local customerEmail = ARGV[4]
local customerPhone = ARGV[5]
local notes = ARGV[6]
local createdAt = ARGV[7]
local requestedItems = cjson.decode(ARGV[8])

if type(requestedItems) ~= "table" or #requestedItems == 0 then
  return cjson.encode({ ok = false, status = 400, error = "Pedido sem itens válidos." })
end

local aggregated = {}
local orderIds = {}
for i = 1, #requestedItems do
  local entry = requestedItems[i]
  local pid = tostring(entry.productId or "")
  local qty = tonumber(entry.quantity) or 0
  if pid == "" or qty <= 0 or math.floor(qty) ~= qty then
    return cjson.encode({ ok = false, status = 400, error = "Item ou quantidade inválidos." })
  end
  if aggregated[pid] then
    aggregated[pid] = aggregated[pid] + qty
  else
    aggregated[pid] = qty
    table.insert(orderIds, pid)
  end
end

local resolvedItems = {}
local totalCents = 0

for i = 1, #orderIds do
  local pid = orderIds[i]
  local qty = aggregated[pid]
  local rawProd = redis.call("HGET", productsKey, pid)
  if not rawProd then
    return cjson.encode({ ok = false, status = 404, error = "Produto não encontrado: " .. pid })
  end
  local prod = cjson.decode(rawProd)
  if prod.active ~= true then
    return cjson.encode({ ok = false, status = 400, error = "Produto indisponível no momento: " .. tostring(prod.name or pid) })
  end
  local currentStock = tonumber(redis.call("HGET", stockKey, pid) or "0")
  if currentStock < qty then
    return cjson.encode({
      ok = false,
      status = 409,
      error = "Estoque insuficiente para " .. tostring(prod.name or pid) .. " (disponível: " .. tostring(currentStock) .. ")."
    })
  end
  local unitPriceCents = tonumber(prod.priceCents or 0)
  if unitPriceCents < 0 then
    unitPriceCents = 0
  end
  local subtotalCents = unitPriceCents * qty
  totalCents = totalCents + subtotalCents
  table.insert(resolvedItems, {
    productId = pid,
    productName = tostring(prod.name or ""),
    slug = tostring(prod.slug or ""),
    quantity = qty,
    unitPriceCents = unitPriceCents,
    subtotalCents = subtotalCents
  })
end

-- All validations passed; decrement stock atomically
for i = 1, #orderIds do
  local pid = orderIds[i]
  local qty = aggregated[pid]
  local newStock = redis.call("HINCRBY", stockKey, pid, -qty)
  local rawProd = redis.call("HGET", productsKey, pid)
  if rawProd then
    local prod = cjson.decode(rawProd)
    prod.stock = newStock
    redis.call("HSET", productsKey, pid, cjson.encode(prod))
  end
end

local orderObj = {
  id = orderId,
  code = orderCode,
  status = "pendente",
  items = resolvedItems,
  totalCents = totalCents,
  customerName = customerName,
  customerEmail = customerEmail,
  customerPhone = customerPhone,
  notes = notes,
  createdAt = createdAt,
  updatedAt = createdAt
}

local orderJson = cjson.encode(orderObj)
redis.call("SET", orderKey, orderJson)
redis.call("LPUSH", ordersListKey, orderId)

return cjson.encode({ ok = true, order = orderObj })
`;

function normalizeProduct(raw: Product): Product {
  const priceCents =
    typeof raw.priceCents === 'number' && Number.isFinite(raw.priceCents) && raw.priceCents >= 0
      ? Math.round(raw.priceCents)
      : parsePriceToCents(raw.price);
  const stock =
    typeof raw.stock === 'number' && Number.isFinite(raw.stock) && raw.stock >= 0
      ? Math.round(raw.stock)
      : 0;
  return {
    ...raw,
    priceCents,
    price: raw.price?.trim() || formatCentsToPriceString(priceCents),
    stock,
  };
}

export async function getStoreState(): Promise<StoreData> {
  const redis = getRedis();
  const state = await redis.get<StoreData>(REDIS_KEYS.storeState);

  if (!state) {
    // Return initial seed structure cleanly so frontend never breaks before first seed run
    const seed = createInitialSeedData();
    return {
      ...seed,
      siteTexts: { ...DEFAULT_SITE_TEXTS },
      products: seed.products.map((p) => normalizeProduct(p)),
    };
  }

  // Merge live product records and atomic stock counts from Redis hashes
  const liveProducts = await listAllProducts();
  const mergedProducts = liveProducts.length > 0 ? liveProducts : (state.products || []).map(normalizeProduct);

  return {
    ...state,
    siteTexts: { ...DEFAULT_SITE_TEXTS, ...(state.siteTexts || {}) },
    products: mergedProducts,
  };
}

export async function saveStoreState(nextState: StoreData): Promise<StoreData> {
  const redis = getRedis();
  const normalizedProducts = (nextState.products || []).map((p) => normalizeProduct(p));
  const stateToSave: StoreData = {
    ...nextState,
    siteTexts: { ...DEFAULT_SITE_TEXTS, ...(nextState.siteTexts || {}) },
    products: normalizedProducts,
  };

  // Replace products hash & stock hash to stay 100% consistent with full CMS save
  const currentIds = (await redis.lrange<string>(REDIS_KEYS.productsOrder, 0, -1)) || [];
  const nextIds = new Set(normalizedProducts.map((p) => p.id));
  const removedIds = currentIds.filter((id) => !nextIds.has(id));

  const pipeline = redis.pipeline();
  pipeline.set(REDIS_KEYS.storeState, stateToSave);
  pipeline.del(REDIS_KEYS.productsOrder);

  for (const id of removedIds) {
    pipeline.hdel(REDIS_KEYS.productsHash, id);
    pipeline.hdel(REDIS_KEYS.stockHash, id);
  }

  if (normalizedProducts.length > 0) {
    pipeline.rpush(
      REDIS_KEYS.productsOrder,
      ...normalizedProducts.map((p) => p.id),
    );
    const prodMap: Record<string, string> = {};
    const stockMap: Record<string, number> = {};
    for (const p of normalizedProducts) {
      prodMap[p.id] = JSON.stringify(p);
      stockMap[p.id] = p.stock ?? 0;
    }
    pipeline.hset(REDIS_KEYS.productsHash, prodMap);
    pipeline.hset(REDIS_KEYS.stockHash, stockMap);
  }

  await pipeline.exec();
  return stateToSave;
}

export async function listAllProducts(): Promise<Product[]> {
  const redis = getRedis();
  const [rawMap, stockMap] = await Promise.all([
    redis.hgetall<Record<string, string | Product>>(REDIS_KEYS.productsHash),
    redis.hgetall<Record<string, string | number>>(REDIS_KEYS.stockHash),
  ]);

  if (!rawMap) return [];

  const products: Product[] = [];
  for (const [id, value] of Object.entries(rawMap)) {
    const parsed = typeof value === 'string' ? (JSON.parse(value) as Product) : value;
    const stockVal = stockMap?.[id];
    const stock = stockVal !== undefined ? Number(stockVal) : parsed.stock ?? 0;
    products.push(
      normalizeProduct({
        ...parsed,
        id,
        stock: Number.isFinite(stock) && stock >= 0 ? Math.round(stock) : 0,
      }),
    );
  }

  return products.sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getProductByIdOrSlug(idOrSlug: string): Promise<Product | null> {
  const redis = getRedis();
  const raw = await redis.hget<string | Product>(REDIS_KEYS.productsHash, idOrSlug);
  if (raw) {
    const parsed = typeof raw === 'string' ? (JSON.parse(raw) as Product) : raw;
    const stockVal = await redis.hget<string | number>(REDIS_KEYS.stockHash, parsed.id);
    const stock = stockVal !== null && stockVal !== undefined ? Number(stockVal) : parsed.stock ?? 0;
    return normalizeProduct({ ...parsed, stock });
  }

  const all = await listAllProducts();
  return all.find((p) => p.slug === idOrSlug || p.id === idOrSlug) || null;
}

export async function upsertProduct(productInput: Product): Promise<Product> {
  const redis = getRedis();
  const product = normalizeProduct({
    ...productInput,
    id: productInput.id || `prod-${crypto.randomUUID()}`,
    slug: slugifyText(productInput.slug || productInput.name),
  });

  const existingOrder = (await redis.lrange<string>(REDIS_KEYS.productsOrder, 0, -1)) || [];
  const existsInOrder = existingOrder.includes(product.id);

  const pipeline = redis.pipeline();
  pipeline.hset(REDIS_KEYS.productsHash, { [product.id]: JSON.stringify(product) });
  pipeline.hset(REDIS_KEYS.stockHash, { [product.id]: product.stock ?? 0 });
  if (!existsInOrder) {
    pipeline.rpush(REDIS_KEYS.productsOrder, product.id);
  }
  await pipeline.exec();

  // Keep store:state snapshot synchronized
  const state = await redis.get<StoreData>(REDIS_KEYS.storeState);
  if (state) {
    const updatedProducts = state.products.some((p) => p.id === product.id)
      ? state.products.map((p) => (p.id === product.id ? product : p))
      : [...state.products, product];
    await redis.set(REDIS_KEYS.storeState, { ...state, products: updatedProducts });
  }

  return product;
}

export async function deleteProductById(id: string): Promise<Product | null> {
  const redis = getRedis();
  const existing = await getProductByIdOrSlug(id);
  if (!existing) return null;

  const pipeline = redis.pipeline();
  pipeline.hdel(REDIS_KEYS.productsHash, existing.id);
  pipeline.hdel(REDIS_KEYS.stockHash, existing.id);
  pipeline.lrem(REDIS_KEYS.productsOrder, 0, existing.id);
  await pipeline.exec();

  const state = await redis.get<StoreData>(REDIS_KEYS.storeState);
  if (state) {
    await redis.set(REDIS_KEYS.storeState, {
      ...state,
      products: state.products.filter((p) => p.id !== existing.id),
    });
  }

  return existing;
}

export async function createOrderAtomic(input: {
  items: Array<{ productId: string; quantity: number }>;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
}): Promise<{ ok: true; order: Order } | { ok: false; status: number; error: string }> {
  const redis = getRedis();
  const orderId = `ord-${crypto.randomUUID()}`;
  const orderCode = `ESD-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const createdAt = new Date().toISOString();

  const rawResult = (await redis.eval(
    CREATE_ORDER_LUA,
    [
      REDIS_KEYS.productsHash,
      REDIS_KEYS.stockHash,
      REDIS_KEYS.ordersList,
      `${REDIS_KEYS.orderPrefix}${orderId}`,
    ],
    [
      orderId,
      orderCode,
      input.customerName,
      input.customerEmail,
      input.customerPhone,
      input.notes,
      createdAt,
      JSON.stringify(input.items),
    ],
  )) as string | { ok: boolean; status?: number; error?: string; order?: Order };

  const parsed = typeof rawResult === 'string' ? (JSON.parse(rawResult) as typeof rawResult & { ok: boolean }) : rawResult;

  if (!parsed || !parsed.ok || !('order' in parsed) || !parsed.order) {
    return {
      ok: false,
      status: (parsed as { status?: number })?.status || 400,
      error: (parsed as { error?: string })?.error || 'Não foi possível concluir o pedido.',
    };
  }

  // Synchronize store:state products stock snapshot (best-effort)
  const state = await redis.get<StoreData>(REDIS_KEYS.storeState);
  if (state) {
    const soldQty = new Map<string, number>();
    for (const item of parsed.order.items as OrderItem[]) {
      soldQty.set(item.productId, (soldQty.get(item.productId) || 0) + item.quantity);
    }
    const updatedProducts = state.products.map((p) => {
      const dec = soldQty.get(p.id);
      if (!dec) return p;
      return { ...p, stock: Math.max(0, (p.stock ?? 0) - dec) };
    });
    await redis.set(REDIS_KEYS.storeState, { ...state, products: updatedProducts });
  }

  return { ok: true, order: parsed.order };
}

export async function listOrders(limit = 100): Promise<Order[]> {
  const redis = getRedis();
  const ids = (await redis.lrange<string>(REDIS_KEYS.ordersList, 0, Math.max(0, limit - 1))) || [];
  if (ids.length === 0) return [];
  const keys = ids.map((id) => `${REDIS_KEYS.orderPrefix}${id}`);
  const rows = await redis.mget<(Order | string | null)[]>(...keys);
  return rows
    .filter((r): r is Order | string => Boolean(r))
    .map((r) => (typeof r === 'string' ? (JSON.parse(r) as Order) : r));
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<Order | null> {
  const redis = getRedis();
  const key = `${REDIS_KEYS.orderPrefix}${id}`;
  const raw = await redis.get<Order | string>(key);
  if (!raw) return null;
  const order = typeof raw === 'string' ? (JSON.parse(raw) as Order) : raw;
  const updated: Order = { ...order, status, updatedAt: new Date().toISOString() };
  await redis.set(key, updated);
  return updated;
}

export async function deleteOrderById(id: string): Promise<boolean> {
  const redis = getRedis();
  const key = `${REDIS_KEYS.orderPrefix}${id}`;
  const removed = await redis.del(key);
  await redis.lrem(REDIS_KEYS.ordersList, 0, id);
  return removed > 0;
}

export async function collectAllReferencedBlobUrls(): Promise<Set<string>> {
  const { collectImageUrls } = await import('./blob.js');
  const redis = getRedis();
  const [state, rawProducts] = await Promise.all([
    redis.get<StoreData>(REDIS_KEYS.storeState),
    redis.hgetall<Record<string, string | Product>>(REDIS_KEYS.productsHash),
  ]);

  const urls = new Set<string>();
  if (state) {
    for (const u of collectImageUrls(state)) urls.add(u);
  }
  if (rawProducts) {
    for (const val of Object.values(rawProducts)) {
      const parsed = typeof val === 'string' ? (JSON.parse(val) as Product) : val;
      for (const u of collectImageUrls(parsed)) urls.add(u);
    }
  }
  return urls;
}

export async function deleteCategoryWithMode(
  categoryId: string,
  mode: 'move' | 'delete',
  targetCategoryId?: string,
): Promise<
  | { ok: true; store: StoreData; movedCount: number; deletedProductsCount: number; removedImageUrls: string[] }
  | { ok: false; status: number; error: string }
> {
  const redis = getRedis();
  const current = await getStoreState();
  const categoryExists = current.categories.some((c) => c.id === categoryId);
  if (!categoryExists) {
    return { ok: false, status: 404, error: 'Categoria não encontrada.' };
  }

  const linkedProducts = current.products.filter((p) => p.categoryId === categoryId);
  const remainingCategories = current.categories.filter((c) => c.id !== categoryId);

  if (linkedProducts.length > 0 && mode === 'move') {
    if (!targetCategoryId || targetCategoryId === categoryId) {
      return { ok: false, status: 400, error: 'Escolha uma categoria de destino válida para mover os produtos.' };
    }
    const targetExists = remainingCategories.some((c) => c.id === targetCategoryId);
    if (!targetExists) {
      return { ok: false, status: 404, error: 'Categoria de destino não encontrada.' };
    }
  }

  const removedImageUrls: string[] = [];
  let nextProducts: Product[];

  if (mode === 'move') {
    nextProducts = current.products.map((p) =>
      p.categoryId === categoryId ? { ...p, categoryId: targetCategoryId! } : p,
    );
  } else {
    for (const prod of linkedProducts) {
      if (prod.imageUrl) removedImageUrls.push(prod.imageUrl);
      if (prod.mobileImageUrl) removedImageUrls.push(prod.mobileImageUrl);
    }
    nextProducts = current.products.filter((p) => p.categoryId !== categoryId);
  }

  const nextState: StoreData = {
    ...current,
    categories: remainingCategories,
    products: nextProducts,
  };

  // Persist permanently without TTL and clean all product hashes/indexes
  const saved = await saveStoreState(nextState);

  if (mode === 'delete' && linkedProducts.length > 0) {
    const pipeline = redis.pipeline();
    for (const prod of linkedProducts) {
      pipeline.hdel(REDIS_KEYS.productsHash, prod.id);
      pipeline.hdel(REDIS_KEYS.stockHash, prod.id);
      pipeline.lrem(REDIS_KEYS.productsOrder, 0, prod.id);
    }
    await pipeline.exec();
  }

  return {
    ok: true,
    store: saved,
    movedCount: mode === 'move' ? linkedProducts.length : 0,
    deletedProductsCount: mode === 'delete' ? linkedProducts.length : 0,
    removedImageUrls,
  };
}

export async function saveContactMessageRedis(msg: Omit<ContactMessage, 'read'>): Promise<ContactMessage> {
  const redis = getRedis();
  const saved: ContactMessage = { ...msg, read: false };
  const pipeline = redis.pipeline();
  pipeline.set(`${REDIS_KEYS.messagePrefix}${saved.id}`, saved);
  pipeline.lpush(REDIS_KEYS.messagesList, saved.id);
  pipeline.ltrim(REDIS_KEYS.messagesList, 0, 199);
  await pipeline.exec();
  return saved;
}

export async function listContactMessagesRedis(limit = 100): Promise<ContactMessage[]> {
  const redis = getRedis();
  const ids = (await redis.lrange<string>(REDIS_KEYS.messagesList, 0, Math.max(0, limit - 1))) || [];
  if (ids.length === 0) return [];
  const keys = ids.map((id) => `${REDIS_KEYS.messagePrefix}${id}`);
  const rows = await redis.mget<(ContactMessage | string | null)[]>(...keys);
  return rows
    .filter((r): r is ContactMessage | string => Boolean(r))
    .map((r) => (typeof r === 'string' ? (JSON.parse(r) as ContactMessage) : r));
}

export async function setContactMessageReadRedis(id: string, read: boolean): Promise<boolean> {
  const redis = getRedis();
  const key = `${REDIS_KEYS.messagePrefix}${id}`;
  const raw = await redis.get<ContactMessage | string>(key);
  if (!raw) return false;
  const msg = typeof raw === 'string' ? (JSON.parse(raw) as ContactMessage) : raw;
  await redis.set(key, { ...msg, read });
  return true;
}

export async function deleteContactMessageRedis(id: string): Promise<boolean> {
  const redis = getRedis();
  const key = `${REDIS_KEYS.messagePrefix}${id}`;
  const removed = await redis.del(key);
  await redis.lrem(REDIS_KEYS.messagesList, 0, id);
  return removed > 0;
}

export function buildPublicStoreView(full: StoreData): StoreData {
  return {
    ...full,
    heroBanners: (full.heroBanners || [])
      .filter((b) => b.active)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .slice(0, 3),
    categories: (full.categories || [])
      .filter((c) => c.active)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    products: (full.products || [])
      .filter((p) => p.active)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    secondaryBanners: (full.secondaryBanners || [])
      .filter((b) => b.active)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .slice(0, 4),
    blogPosts: (full.blogPosts || []).filter((p) => p.status === 'published'),
  };
}
