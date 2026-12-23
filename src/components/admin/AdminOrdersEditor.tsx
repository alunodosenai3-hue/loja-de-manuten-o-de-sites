import { useState } from 'react';
import { AlertCircle, Clock, Mail, Phone, RefreshCw, ShoppingBag, Trash2, User } from 'lucide-react';
import type { Order, OrderStatus } from '../../types/store';
import { formatPriceCents } from '../../utils/storeHelpers';

interface AdminOrdersEditorProps {
  orders: Order[];
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<boolean>;
  onDeleteOrder?: (orderId: string) => Promise<boolean>;
  onAskConfirm?: (title: string, message: string, onConfirm: () => void) => void;
}

const STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  pendente: {
    label: 'Pendente',
    className: 'bg-[#FFFBEB] border-[#F59E0B]/50 text-[#92400E]',
  },
  confirmado: {
    label: 'Confirmado',
    className: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
  cancelado: {
    label: 'Cancelado',
    className: 'bg-red-50 border-red-200 text-red-800',
  },
};

export function AdminOrdersEditor({
  orders,
  loading,
  error,
  onRefresh,
  onUpdateStatus,
  onDeleteOrder,
  onAskConfirm,
}: AdminOrdersEditorProps) {
  const [filterStatus, setFilterStatus] = useState<'todos' | OrderStatus>('todos');
  const [updatingId, setUpdatingId] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string>('');

  const filtered = orders.filter((o) =>
    filterStatus === 'todos' ? true : o.status === filterStatus,
  );

  const pendingCount = orders.filter((o) => o.status === 'pendente').length;
  const totalRevenueCents = orders
    .filter((o) => o.status !== 'cancelado')
    .reduce((acc, o) => acc + (o.totalCents || 0), 0);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await onUpdateStatus(orderId, nextStatus);
    } finally {
      setUpdatingId('');
    }
  };

  const requestDeleteOrder = (order: Order) => {
    if (!onDeleteOrder || !onAskConfirm) return;
    onAskConfirm(
      'Excluir pedido',
      `Deseja excluir permanentemente o pedido ${order.code || order.id} de "${order.customerName}"? Esta ação não pode ser desfeita.`,
      () => {
        void (async () => {
          setDeletingId(order.id);
          try {
            await onDeleteOrder(order.id);
          } finally {
            setDeletingId('');
          }
        })();
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Pedidos</h2>
          <p className="text-sm text-[#5A5248]">
            Pedidos registrados pela loja com baixa atômica de estoque. Pagamento externo/manual (status inicial <strong>pendente</strong>).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] disabled:opacity-60 text-sm font-semibold text-[#1F1C18] shrink-0"
        >
          <RefreshCw className={`w-4 h-4 text-[#0284C7] ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Atualizar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E8DFD1] p-4">
          <p className="text-xs text-[#6E6559]">Total de pedidos</p>
          <p className="font-display text-2xl font-bold text-[#1F1C18] tabular-nums mt-1">
            {orders.length}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E8DFD1] p-4">
          <p className="text-xs text-[#6E6559]">Aguardando atendimento (pendentes)</p>
          <p className="font-display text-2xl font-bold text-[#D97706] tabular-nums mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E8DFD1] p-4">
          <p className="text-xs text-[#6E6559]">Valor total (exceto cancelados)</p>
          <p className="font-display text-2xl font-bold text-[#0284C7] tabular-nums mt-1">
            {totalRevenueCents > 0 ? formatPriceCents(totalRevenueCents) : 'R$ 0,00'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['todos', 'pendente', 'confirmado', 'cancelado'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilterStatus(status)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              filterStatus === status
                ? 'bg-[#0284C7] border-[#0284C7] text-white'
                : 'bg-white border-[#E8DFD1] text-[#4A433A] hover:bg-[#F7F3EC]'
            }`}
          >
            {status === 'todos'
              ? `Todos (${orders.length})`
              : `${STATUS_META[status].label} (${orders.filter((o) => o.status === status).length})`}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading && orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E8DFD1] p-10 text-center text-sm text-[#5A5248]">
          Carregando pedidos...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-[#E8DFD1] p-10 text-center space-y-2">
          <ShoppingBag className="w-8 h-8 text-[#D97706] mx-auto" aria-hidden="true" />
          <p className="font-semibold text-[#1F1C18]">Nenhum pedido encontrado</p>
          <p className="text-sm text-[#6E6559]">
            Quando um cliente solicitar um serviço ou produto com estoque na vitrine, o pedido aparecerá aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const meta = STATUS_META[order.status] || STATUS_META.pendente;
            const dateStr = order.createdAt
              ? new Date(order.createdAt).toLocaleString('pt-BR')
              : 'Data indisponível';

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-[#E8DFD1] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8DFD1]/80 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-base text-[#1F1C18] tabular-nums">
                        Pedido {order.code || order.id}
                      </span>
                      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${meta.className}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E6559] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{dateStr}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-[11px] text-[#6E6559]">Total calculado no servidor</p>
                      <p className="font-display font-bold text-lg text-[#1F1C18] tabular-nums">
                        {order.totalCents > 0 ? formatPriceCents(order.totalCents) : 'Sob consulta'}
                      </p>
                    </div>
                    <select
                      aria-label={`Alterar status do pedido ${order.code}`}
                      value={order.status}
                      disabled={updatingId === order.id || deletingId === order.id}
                      onChange={(e) => void handleStatusChange(order.id, e.target.value as OrderStatus)}
                      className="px-3 py-2 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-xs font-semibold text-[#1F1C18] disabled:opacity-60"
                    >
                      <option value="pendente">Pendente</option>
                      <option value="confirmado">Confirmado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                    {onDeleteOrder && onAskConfirm && (
                      <button
                        type="button"
                        disabled={deletingId === order.id}
                        onClick={() => requestDeleteOrder(order)}
                        aria-label={`Excluir pedido ${order.code || order.id}`}
                        title="Excluir pedido"
                        className="p-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-red-50 hover:border-red-200 text-red-700 disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 text-sm">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#6E6559]">Cliente</p>
                    <p className="flex items-center gap-2 font-medium text-[#1F1C18]">
                      <User className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                      <span>{order.customerName}</span>
                    </p>
                    <p className="flex items-center gap-2 text-[#4A433A] break-all">
                      <Mail className="w-4 h-4 text-[#0284C7] shrink-0" aria-hidden="true" />
                      <a href={`mailto:${order.customerEmail}`} className="hover:underline">
                        {order.customerEmail}
                      </a>
                    </p>
                    <p className="flex items-center gap-2 text-[#4A433A]">
                      <Phone className="w-4 h-4 text-[#0284C7] shrink-0" aria-hidden="true" />
                      <span>{order.customerPhone}</span>
                    </p>
                    {order.notes && (
                      <p className="text-xs text-[#5A5248] bg-[#F7F3EC] rounded-lg px-3 py-2 mt-2">
                        <strong>Observações:</strong> {order.notes}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#6E6559]">Itens</p>
                    <ul className="divide-y divide-[#E8DFD1]/70 rounded-xl border border-[#E8DFD1] bg-[#FFFCF7]">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${order.id}-${item.productId}-${idx}`}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#1F1C18] truncate">{item.productName}</p>
                            <p className="text-xs text-[#6E6559] tabular-nums">
                              Qtd.: {item.quantity} · Unit.:{' '}
                              {item.unitPriceCents > 0 ? formatPriceCents(item.unitPriceCents) : 'Sob consulta'}
                            </p>
                          </div>
                          <span className="font-semibold text-[#1F1C18] tabular-nums shrink-0">
                            {item.subtotalCents > 0 ? formatPriceCents(item.subtotalCents) : '—'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
