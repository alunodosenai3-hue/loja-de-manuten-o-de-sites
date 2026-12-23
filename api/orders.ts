import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAdmin } from './_lib/auth.js';
import { isRedisConfigured } from './_lib/env.js';
import { getClientIp, getQueryParam, readJsonBody, sendJson, setNoStore } from './_lib/http.js';
import { checkRateLimit } from './_lib/ratelimit.js';
import { createOrderAtomic, deleteOrderById, listOrders, updateOrderStatus } from './_lib/redis.js';
import {
  createOrderSchema,
  formatZodError,
  updateOrderStatusSchema,
} from './_lib/schemas.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (!isRedisConfigured()) {
    sendJson(res, 503, {
      error: 'Banco de dados Redis não configurado. Defina KV_REST_API_URL e KV_REST_API_TOKEN.',
    });
    return;
  }

  if (method === 'GET') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      setNoStore(res);
      const orders = await listOrders(100);
      sendJson(res, 200, { orders });
    } catch (err) {
      console.error('[GET /api/orders] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, { error: 'Erro ao listar os pedidos.' });
    }
    return;
  }

  if (method === 'POST') {
    try {
      const ip = getClientIp(req);
      const rl = await checkRateLimit('order', ip);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSeconds));
        sendJson(res, 429, {
          error: `Muitas solicitações de pedido. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
        });
        return;
      }

      const body = await readJsonBody(req, 64 * 1024);
      const parsed = createOrderSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }

      const result = await createOrderAtomic({
        items: parsed.data.items,
        customerName: parsed.data.customerName,
        customerEmail: parsed.data.customerEmail,
        customerPhone: parsed.data.customerPhone,
        notes: parsed.data.notes,
      });

      if (!result.ok) {
        sendJson(res, result.status, { error: result.error });
        return;
      }

      sendJson(res, 201, {
        ok: true,
        order: result.order,
        message: 'Pedido registrado com status pendente. Em breve nossa equipe entrará em contato para finalizar.',
      });
    } catch (err) {
      console.error('[POST /api/orders] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Não foi possível criar o pedido.',
      });
    }
    return;
  }

  if (method === 'PATCH') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      const body = await readJsonBody(req, 16 * 1024);
      const parsed = updateOrderStatusSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }

      const updated = await updateOrderStatus(parsed.data.id, parsed.data.status);
      if (!updated) {
        sendJson(res, 404, { error: 'Pedido não encontrado.' });
        return;
      }

      sendJson(res, 200, { ok: true, order: updated });
    } catch (err) {
      console.error('[PATCH /api/orders] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, { error: 'Erro ao atualizar o status do pedido.' });
    }
    return;
  }

  if (method === 'DELETE') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const id = getQueryParam(req, 'id').trim();
    if (!id) {
      sendJson(res, 400, { error: 'Informe o identificador do pedido.' });
      return;
    }

    try {
      const removed = await deleteOrderById(id);
      if (!removed) {
        sendJson(res, 404, { error: 'Pedido não encontrado.' });
        return;
      }
      sendJson(res, 200, { ok: true, id });
    } catch (err) {
      console.error('[DELETE /api/orders] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, { error: 'Erro ao excluir o pedido.' });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
  sendJson(res, 405, { error: 'Método não permitido.' });
}
