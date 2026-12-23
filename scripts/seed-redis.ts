import 'dotenv/config';
import { Redis } from '@upstash/redis';
import { createInitialSeedData } from '../server/seed.js';
import { DEFAULT_SITE_TEXTS } from '../src/utils/siteTexts.js';
import type { Product, StoreData } from '../src/types/store.js';

const REDIS_KEYS = {
  storeState: 'store:state',
  productsHash: 'store:products',
  productsOrder: 'store:products:order',
  stockHash: 'store:stock',
} as const;

const DEMO_DEFAULT_PRICING: Record<string, { priceCents: number; price: string; stock: number }> = {
  'prod-criacao-1': { priceCents: 149000, price: '1.490,00', stock: 10 },
  'prod-criacao-2': { priceCents: 89000, price: '890,00', stock: 15 },
  'prod-criacao-3': { priceCents: 249000, price: '2.490,00', stock: 8 },
  'prod-criacao-4': { priceCents: 179000, price: '1.790,00', stock: 10 },
  'prod-manutencao-1': { priceCents: 29900, price: '299,00', stock: 25 },
  'prod-manutencao-2': { priceCents: 35000, price: '350,00', stock: 20 },
  'prod-manutencao-3': { priceCents: 42000, price: '420,00', stock: 20 },
  'prod-panfletagem-1': { priceCents: 15000, price: '150,00', stock: 30 },
  'prod-panfletagem-2': { priceCents: 28000, price: '280,00', stock: 25 },
  'prod-panfletagem-3': { priceCents: 49000, price: '490,00', stock: 15 },
};

function enrichDemoProduct(product: Product): Product {
  const defaults = DEMO_DEFAULT_PRICING[product.id];
  return {
    ...product,
    priceCents: defaults?.priceCents ?? product.priceCents ?? 0,
    price: product.price || defaults?.price || '',
    stock: defaults?.stock ?? product.stock ?? 10,
  };
}

async function main() {
  const force = process.argv.includes('--force');

  const hasUrl = Boolean(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL);
  const hasToken = Boolean(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN);

  if (!hasUrl || !hasToken) {
    console.error(
      'Erro: defina KV_REST_API_URL e KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN) antes de rodar o seed.',
    );
    process.exit(1);
  }

  const redis = Redis.fromEnv();
  const existing = await redis.get<StoreData>(REDIS_KEYS.storeState);

  if (existing && !force) {
    console.log(
      'O Redis já possui dados cadastrados em "store:state". Nada foi sobrescrito.\nUse "npm run seed:redis -- --force" se desejar reiniciar o catálogo demonstrativo.',
    );
    return;
  }

  const rawSeed = createInitialSeedData();
  const products = rawSeed.products.map(enrichDemoProduct);
  const fullState: StoreData = {
    ...rawSeed,
    siteTexts: { ...DEFAULT_SITE_TEXTS },
    products,
  };

  const pipeline = redis.pipeline();
  pipeline.set(REDIS_KEYS.storeState, fullState);
  pipeline.del(REDIS_KEYS.productsOrder);
  pipeline.del(REDIS_KEYS.productsHash);
  pipeline.del(REDIS_KEYS.stockHash);

  if (products.length > 0) {
    pipeline.rpush(REDIS_KEYS.productsOrder, ...products.map((p) => p.id));
    const prodMap: Record<string, string> = {};
    const stockMap: Record<string, number> = {};
    for (const p of products) {
      prodMap[p.id] = JSON.stringify(p);
      stockMap[p.id] = p.stock ?? 0;
    }
    pipeline.hset(REDIS_KEYS.productsHash, prodMap);
    pipeline.hset(REDIS_KEYS.stockHash, stockMap);
  }

  await pipeline.exec();

  console.log(`Seed concluído com sucesso! ${products.length} produtos/serviços gravados no Upstash Redis.`);
}

main().catch((err) => {
  console.error('Falha ao executar seed no Redis:', err instanceof Error ? err.message : err);
  process.exit(1);
});
