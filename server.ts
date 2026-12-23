import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createInitialAdminUser,
  createOrderSqlite,
  deleteCategorySqlite,
  deleteContactMessage,
  deleteOrderSqlite,
  getStoreData,
  listContactMessages,
  listOrdersSqlite,
  markContactMessageRead,
  saveContactMessage,
  saveStoreData,
  UPLOADS_DIR,
  updateAdminPassword,
  updateOrderStatusSqlite,
} from './server/db.ts';
import {
  hashPasswordScrypt,
  isEnvAuthConfigured,
  isEnvUsernameConfigured,
  needsInitialBootstrap,
  signSessionToken,
  verifyAdminCredentials,
  verifySessionToken,
} from './server/auth.ts';
import {
  cleanText,
  detectImageExtensionFromBuffer,
  sanitizeStoreData,
  slugify,
} from './server/validation.ts';
import {
  categoryDeleteSchema,
  createOrderSchema,
  formatCentsToPriceString,
  formatZodError,
  productInputSchema,
  productPatchSchema,
  updateOrderStatusSchema,
} from './api/_lib/schemas.ts';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  extractSessionCookie,
  verifyCsrfForMutation,
} from './api/_lib/auth.ts';
import { isBlobConfigured, isRedisConfigured } from './api/_lib/env.ts';
import vercelStoreHandler from './api/store.ts';
import vercelAuthHandler from './api/auth.ts';
import vercelProductsHandler from './api/products.ts';
import vercelProductIdHandler from './api/products/[id].ts';
import vercelOrdersHandler from './api/orders.ts';
import vercelBlobHandler from './api/blob.ts';
import vercelAdminHandler from './api/admin.ts';
import vercelContactHandler from './api/contact.ts';
import type { Product } from './src/types/store.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

function extractLocalAdmin(req: Request): string | null {
  // Prefer HttpOnly cookie session
  const cookieToken = extractSessionCookie(req);
  if (cookieToken) {
    const payload = verifySessionToken(cookieToken);
    if (payload?.sub) return payload.sub;
  }
  // Optional Bearer support only for automated API checks
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const payload = verifySessionToken(auth.slice(7).trim());
    if (payload?.sub) return payload.sub;
  }
  return null;
}

function requireLocalAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!verifyCsrfForMutation(req)) {
    res.status(403).json({ error: 'Origem da requisição não autorizada.' });
    return;
  }
  const adminUser = extractLocalAdmin(req);
  if (!adminUser) {
    res.status(401).json({ error: 'Sessão administrativa expirada ou inválida. Faça login novamente.' });
    return;
  }
  (req as Request & { adminUser?: string }).adminUser = adminUser;
  next();
}

function toPublicStoreData() {
  const full = getStoreData();
  return {
    ...full,
    heroBanners: full.heroBanners
      .filter((b) => b.active)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .slice(0, 3),
    categories: full.categories
      .filter((c) => c.active)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    products: full.products
      .filter((p) => p.active)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    secondaryBanners: full.secondaryBanners
      .filter((b) => b.active)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .slice(0, 4),
    blogPosts: full.blogPosts.filter((p) => p.status === 'published'),
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '8mb' }));

  // Local uploaded image preview route (Vercel production uses Vercel Blob directly)
  app.get('/uploads/:filename', (req, res) => {
    const rawName = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(rawName)) {
      res.status(404).json({ error: 'Imagem não encontrada.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Acesso negado.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Imagem não encontrada.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // Public Store Data
  app.get('/api/store', (req, res) => {
    if (isRedisConfigured()) {
      void vercelStoreHandler(req, res);
      return;
    }
    try {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.json(toPublicStoreData());
    } catch (err) {
      console.error('Erro ao carregar dados públicos da loja:', err);
      res.status(500).json({ error: 'Erro ao carregar dados da loja.' });
    }
  });

  // Unified /api/auth (GET status, POST login/logout) matching Vercel serverless route
  app.get('/api/auth', (req, res) => {
    if (isRedisConfigured()) {
      void vercelAuthHandler(req, res);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    const adminUser = extractLocalAdmin(req);
    res.json({
      authenticated: Boolean(adminUser),
      needsBootstrap: needsInitialBootstrap(),
      envManaged: isEnvAuthConfigured(),
      envHasUsername: isEnvUsernameConfigured(),
      username: adminUser || undefined,
    });
  });

  app.post('/api/auth', (req, res) => {
    if (isRedisConfigured()) {
      void vercelAuthHandler(req, res);
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (body?.action === 'logout') {
      if (!verifyCsrfForMutation(req)) {
        res.status(403).json({ error: 'Origem da requisição não autorizada.' });
        return;
      }
      res.setHeader('Set-Cookie', buildClearSessionCookieHeader(req));
      res.json({ ok: true });
      return;
    }

    if (needsInitialBootstrap()) {
      res.status(400).json({
        error: 'Nenhuma senha administrativa foi configurada ainda. Crie a senha inicial primeiro.',
      });
      return;
    }

    const username = cleanText(body?.username, 80);
    const password = typeof body?.password === 'string' ? body.password : '';
    const result = verifyAdminCredentials(username, password);
    if (!result.ok || !result.username) {
      res.status(401).json({ error: 'Usuário ou senha inválidos.' });
      return;
    }

    const token = signSessionToken(result.username);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(token, req));
    res.json({ ok: true, username: result.username });
  });

  // Legacy auth endpoints preserved for compatibility in local preview
  app.get('/api/auth/status', (req, res) => {
    const adminUser = extractLocalAdmin(req);
    res.json({
      authenticated: Boolean(adminUser),
      needsBootstrap: needsInitialBootstrap(),
      envManaged: isEnvAuthConfigured(),
      envHasUsername: isEnvUsernameConfigured(),
      username: adminUser || undefined,
    });
  });

  app.post('/api/auth/bootstrap', (req, res) => {
    if (!needsInitialBootstrap()) {
      res.status(403).json({
        error: 'O acesso administrativo já foi configurado. Use a tela de login.',
      });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const username = cleanText(body?.username, 80);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || username.length < 3) {
      res.status(400).json({ error: 'O usuário deve ter pelo menos 3 caracteres.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'A senha inicial deve ter no mínimo 8 caracteres.' });
      return;
    }

    const hash = hashPasswordScrypt(password);
    const created = createInitialAdminUser(username, hash);
    if (!created) {
      res.status(409).json({ error: 'Administrador já cadastrado.' });
      return;
    }

    const token = signSessionToken(username);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(token, req));
    res.status(201).json({ ok: true, username });
  });

  app.post('/api/auth/change-password', requireLocalAdmin, (req, res) => {
    if (isEnvAuthConfigured()) {
      res.status(400).json({
        error: 'As credenciais são gerenciadas pelas variáveis de ambiente (ADMIN_PASSWORD) no servidor.',
      });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const adminUser = (req as Request & { adminUser?: string }).adminUser || '';

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'A nova senha deve ter no mínimo 8 caracteres.' });
      return;
    }

    const check = verifyAdminCredentials(adminUser, currentPassword);
    if (!check.ok) {
      res.status(401).json({ error: 'A senha atual está incorreta.' });
      return;
    }

    const updated = updateAdminPassword(adminUser.toLowerCase(), hashPasswordScrypt(newPassword));
    if (!updated) {
      res.status(500).json({ error: 'Não foi possível atualizar a senha.' });
      return;
    }
    res.json({ ok: true, message: 'Senha atualizada com sucesso.' });
  });

  // Public Contact Form Submission
  app.post('/api/contact', (req, res) => {
    if (isRedisConfigured()) {
      void vercelContactHandler(req, res);
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const name = cleanText(body?.name, 120);
    const email = cleanText(body?.email, 140);
    const phone = cleanText(body?.phone, 40);
    const subject = cleanText(body?.subject, 160);
    const message = cleanText(body?.message, 2500);

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Informe seu nome completo.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
      return;
    }
    if (!message || message.length < 5) {
      res.status(400).json({ error: 'Escreva uma mensagem com pelo menos 5 caracteres.' });
      return;
    }

    const saved = saveContactMessage({
      id: `msg-${crypto.randomUUID()}`,
      name,
      email,
      phone,
      subject: subject || 'Contato pela loja virtual',
      message,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({
      ok: true,
      id: saved.id,
      message: 'Mensagem registrada com sucesso. Nossa equipe poderá visualizá-la no painel administrativo.',
    });
  });

  // Products REST endpoints (mirroring /api/products & /api/products/[id])
  app.get('/api/products', (req, res) => {
    if (isRedisConfigured()) {
      void vercelProductsHandler(req, res);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    const store = getStoreData();
    const includeInactive = req.query.includeInactive === '1' && Boolean(extractLocalAdmin(req));
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    let products = includeInactive ? store.products : store.products.filter((p) => p.active);
    if (category) {
      products = products.filter((p) => p.categoryId === category);
    }
    products.sort((a, b) => a.displayOrder - b.displayOrder);
    res.json({ products });
  });

  app.get('/api/products/:id', (req, res) => {
    if (isRedisConfigured()) {
      void vercelProductIdHandler(req, res);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    const idOrSlug = String(req.params.id || '');
    const store = getStoreData();
    const prod = store.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    if (!prod || (!prod.active && !extractLocalAdmin(req))) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    res.json({ product: prod });
  });

  app.post('/api/products', (req, res, next) => {
    if (isRedisConfigured()) {
      void vercelProductsHandler(req, res);
      return;
    }
    requireLocalAdmin(req, res, next);
  }, (req, res) => {
    const parsed = productInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const store = getStoreData();
    const data = parsed.data;
    const product: Product = {
      id: data.id || `prod-${crypto.randomUUID()}`,
      name: data.name,
      slug: slugify(data.slug || data.name),
      categoryId: data.categoryId,
      imageUrl: data.imageUrl,
      mobileImageUrl: data.mobileImageUrl,
      imageAlt: data.imageAlt,
      shortDescription: data.shortDescription,
      fullDescription: data.fullDescription,
      priceCents: data.priceCents,
      price: data.price || formatCentsToPriceString(data.priceCents),
      stock: data.stock,
      buttonText: data.buttonText,
      buttonType: data.buttonType,
      destinationUrl: data.destinationUrl,
      whatsappMessage: data.whatsappMessage,
      active: data.active,
      displayOrder: data.displayOrder,
      seoTitle: data.seoTitle,
      seoDescription: data.seoDescription,
      isDemo: data.isDemo,
    };
    const nextProducts = store.products.some((p) => p.id === product.id)
      ? store.products.map((p) => (p.id === product.id ? product : p))
      : [...store.products, product];
    saveStoreData({ ...store, products: nextProducts });
    res.status(201).json({ ok: true, product });
  });

  const handleUpdateProduct = (req: Request, res: Response) => {
    const idOrSlug = String(req.params.id || '');
    const store = getStoreData();
    const existing = store.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    if (!existing) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    const parsed = productPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const patch = parsed.data;
    const nextPriceCents = patch.priceCents !== undefined ? patch.priceCents : existing.priceCents ?? 0;
    const updated: Product = {
      ...existing,
      ...patch,
      id: existing.id,
      slug: patch.slug ? slugify(patch.slug) : existing.slug,
      priceCents: nextPriceCents,
      price:
        patch.price !== undefined
          ? patch.price
          : patch.priceCents !== undefined
            ? formatCentsToPriceString(nextPriceCents)
            : existing.price,
      stock: patch.stock !== undefined ? patch.stock : existing.stock ?? 0,
    };
    saveStoreData({
      ...store,
      products: store.products.map((p) => (p.id === existing.id ? updated : p)),
    });
    res.json({ ok: true, product: updated });
  };

  const delegateProductIdIfRedis = (req: Request, res: Response, next: NextFunction) => {
    if (isRedisConfigured()) {
      void vercelProductIdHandler(req, res);
      return;
    }
    requireLocalAdmin(req, res, next);
  };

  app.put('/api/products/:id', delegateProductIdIfRedis, handleUpdateProduct);
  app.patch('/api/products/:id', delegateProductIdIfRedis, handleUpdateProduct);

  app.delete('/api/products/:id', delegateProductIdIfRedis, (req, res) => {
    const idOrSlug = String(req.params.id || '');
    const store = getStoreData();
    const existing = store.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    if (!existing) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    saveStoreData({
      ...store,
      products: store.products.filter((p) => p.id !== existing.id),
    });
    res.json({ ok: true, id: existing.id });
  });

  // Orders endpoints (delegates to Redis Lua handler when configured; falls back to atomic SQLite in local preview)
  app.get('/api/orders', (req, res, next) => {
    if (isRedisConfigured()) {
      void vercelOrdersHandler(req, res);
      return;
    }
    requireLocalAdmin(req, res, next);
  }, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ orders: listOrdersSqlite(100) });
  });

  app.post('/api/orders', (req, res) => {
    if (isRedisConfigured()) {
      void vercelOrdersHandler(req, res);
      return;
    }
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const result = createOrderSqlite(parsed.data);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      ok: true,
      order: result.order,
      message: 'Pedido registrado com status pendente.',
    });
  });

  app.patch('/api/orders', (req, res, next) => {
    if (isRedisConfigured()) {
      void vercelOrdersHandler(req, res);
      return;
    }
    requireLocalAdmin(req, res, next);
  }, (req, res) => {
    const parsed = updateOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const updated = updateOrderStatusSqlite(parsed.data.id, parsed.data.status);
    if (!updated) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    res.json({ ok: true, order: updated });
  });

  app.delete('/api/orders', (req, res, next) => {
    if (isRedisConfigured()) {
      void vercelOrdersHandler(req, res);
      return;
    }
    requireLocalAdmin(req, res, next);
  }, (req, res) => {
    const id = cleanText(req.query.id, 120);
    if (!id) {
      res.status(400).json({ error: 'Informe o identificador do pedido.' });
      return;
    }
    if (!deleteOrderSqlite(id)) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    res.json({ ok: true, id });
  });

  // Vercel Blob handler (uses real /api/blob when BLOB_READ_WRITE_TOKEN is set; returns 503 for local fallback otherwise)
  app.all('/api/blob', (req, res) => {
    if (isBlobConfigured()) {
      void vercelBlobHandler(req, res);
      return;
    }
    res.status(503).json({
      error: 'Vercel Blob não configurado. Defina BLOB_READ_WRITE_TOKEN nas variáveis de ambiente.',
    });
  });

  // Unified /api/admin endpoint matching Vercel serverless route
  const delegateAdminIfRedis = (req: Request, res: Response, next: NextFunction) => {
    if (isRedisConfigured()) {
      void vercelAdminHandler(req, res);
      return;
    }
    requireLocalAdmin(req, res, next);
  };

  app.get('/api/admin', delegateAdminIfRedis, (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    if (req.query.resource === 'messages') {
      res.json({ messages: listContactMessages() });
      return;
    }
    res.json({
      store: getStoreData(),
      messages: listContactMessages(),
      orders: listOrdersSqlite(100),
    });
  });

  app.put('/api/admin', delegateAdminIfRedis, (req, res) => {
    try {
      const current = getStoreData();
      const sanitized = sanitizeStoreData(req.body, current);
      const saved = saveStoreData(sanitized);
      res.json({ ok: true, store: saved });
    } catch (err) {
      console.error('Erro ao salvar dados da loja:', err);
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Erro ao validar ou salvar os dados.',
      });
    }
  });

  app.patch('/api/admin', delegateAdminIfRedis, (req, res) => {
    if (req.query.resource === 'messages') {
      const id = cleanText(req.query.id, 80);
      const read = Boolean((req.body as Record<string, unknown> | undefined)?.read);
      if (!markContactMessageRead(id, read)) {
        res.status(404).json({ error: 'Mensagem não encontrada.' });
        return;
      }
      res.json({ ok: true });
      return;
    }
    res.status(400).json({ error: 'Recurso inválido.' });
  });

  app.delete('/api/admin', delegateAdminIfRedis, (req, res) => {
    if (req.query.resource === 'category') {
      const parsed = categoryDeleteSchema.safeParse({
        id: cleanText(req.query.id, 120),
        mode: cleanText(req.query.mode, 20),
        targetCategoryId: cleanText(req.query.targetCategoryId, 120) || undefined,
      });
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const outcome = deleteCategorySqlite(
        parsed.data.id,
        parsed.data.mode,
        parsed.data.targetCategoryId,
      );
      if (!outcome.ok) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      res.json({
        ok: true,
        store: outcome.store,
        movedCount: outcome.movedCount,
        deletedProductsCount: outcome.deletedProductsCount,
        failedBlobUrls: [],
      });
      return;
    }
    if (req.query.resource === 'messages') {
      const id = cleanText(req.query.id, 80);
      if (!deleteContactMessage(id)) {
        res.status(404).json({ error: 'Mensagem não encontrada.' });
        return;
      }
      res.json({ ok: true });
      return;
    }
    res.status(400).json({ error: 'Recurso inválido.' });
  });

  // Local file upload fallback endpoint (protected by cookie auth)
  app.post('/api/admin/upload', requireLocalAdmin, (req, res) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const dataBase64 = typeof body?.dataBase64 === 'string' ? body.dataBase64 : '';
      const mimeType = typeof body?.mimeType === 'string' ? body.mimeType : '';

      if (!dataBase64) {
        res.status(400).json({ error: 'Nenhum arquivo de imagem enviado.' });
        return;
      }

      const allowedMime = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
      if (mimeType && !allowedMime.has(mimeType.toLowerCase())) {
        res.status(400).json({ error: 'Formato não permitido. Envie apenas imagens PNG, JPG ou WEBP.' });
        return;
      }

      const cleanBase64 = dataBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');

      if (buffer.length === 0) {
        res.status(400).json({ error: 'Arquivo de imagem vazio ou corrompido.' });
        return;
      }
      if (buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'A imagem excede o limite máximo de 5 MB.' });
        return;
      }

      const ext = detectImageExtensionFromBuffer(buffer);
      if (!ext) {
        res.status(400).json({
          error: 'Conteúdo do arquivo inválido. Envie uma imagem real nos formatos PNG, JPG ou WEBP.',
        });
        return;
      }

      const filename = `img-${crypto.randomUUID()}.${ext}`;
      const destination = path.resolve(UPLOADS_DIR, filename);
      if (!destination.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(403).json({ error: 'Caminho de arquivo inválido.' });
        return;
      }

      fs.writeFileSync(destination, buffer);
      res.status(201).json({
        ok: true,
        url: `/uploads/${filename}`,
        filename,
        sizeBytes: buffer.length,
      });
    } catch (err) {
      console.error('Erro no upload de imagem:', err);
      res.status(500).json({ error: 'Falha ao processar o envio da imagem.' });
    }
  });

  // Frontend Vite middleware in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor da loja em execução na porta ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar servidor:', err);
  process.exit(1);
});
