import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Clock3,
  CornerDownRight,
  Download,
  Info,
  PackageCheck,
  Search,
  Truck,
  X,
} from 'lucide-react';
import {
  computeMatchedTotalKopecks,
  formatRub,
  pluralizeRu,
} from '../../shared/money.js';
import type { OrderItem, OrderViewModel } from '../../shared/types.js';

export interface JumpRequest {
  itemId: number;
  nonce: number;
}

interface OrderItemsSectionProps {
  order: OrderViewModel;
  jumpRequest: JumpRequest | null;
  onNotify: (message: string) => void;
}

type FilterMode = 'all' | 'matched' | 'pending';

function shippingBadgeStyle(eta: string | null): string {
  if (!eta) return 'bg-amber-50 text-amber-900 ring-amber-600/25';
  if (eta.includes('Отгружено')) return 'bg-emerald-50 text-emerald-800 ring-emerald-600/20';
  if (eta.includes('5-7')) return 'bg-indigo-50 text-indigo-800 ring-indigo-600/20';
  return 'bg-slate-100/90 text-slate-700 ring-slate-500/15';
}

export function OrderItemsSection({
  order,
  jumpRequest,
  onNotify,
}: OrderItemsSectionProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [copiedSku, setCopiedSku] = useState<string | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<number | null>(null);
  const [pendingScrollItemId, setPendingScrollItemId] = useState<number | null>(null);

  useEffect(() => {
    if (!jumpRequest) return;
    const { itemId } = jumpRequest;

    setFilter('all');
    setQuery('');
    setHighlightedItemId(itemId);
    setPendingScrollItemId(itemId);

    const clearTimer = window.setTimeout(() => {
      setHighlightedItemId((prev) => (prev === itemId ? null : prev));
    }, 2500);

    return () => {
      window.clearTimeout(clearTimer);
    };
  }, [jumpRequest]);

  useEffect(() => {
    if (pendingScrollItemId === null || filter !== 'all' || query !== '') return;

    const desktopRow = document.getElementById(`order-item-${pendingScrollItemId}`);
    const mobileCard = document.getElementById(`order-item-mobile-${pendingScrollItemId}`);
    const target =
      desktopRow && desktopRow.offsetParent !== null ? desktopRow : mobileCard ?? desktopRow;

    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setPendingScrollItemId(null);
    }
  }, [pendingScrollItemId, filter, query]);

  const isFiltered = filter !== 'all' || query.trim().length > 0;

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return order.items.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!q) return true;
      return (
        item.clientName.toLowerCase().includes(q) ||
        (item.supplierName?.toLowerCase().includes(q) ?? false) ||
        (item.supplierSku?.toLowerCase().includes(q) ?? false) ||
        String(item.id) === q
      );
    });
  }, [order.items, filter, query]);

  const visibleSummary = useMemo(() => {
    const matchedInView = filteredItems.filter((i) => i.status === 'matched');
    const pendingInView = filteredItems.length - matchedInView.length;
    const totalQty = filteredItems.reduce((sum, i) => sum + i.quantity, 0);
    const matchedTotal = computeMatchedTotalKopecks(filteredItems);
    return {
      matchedCount: matchedInView.length,
      pendingCount: pendingInView,
      totalQty,
      matchedTotal,
    };
  }, [filteredItems]);

  const progressPercent = Math.round((order.matchedCount / order.totalCount) * 100);
  const csvDownloadUrl = `/api/v1/orders/${encodeURIComponent(order.number)}/specification.csv?state=${encodeURIComponent(order.scenario.id)}`;

  const handleCopySku = (sku: string) => {
    navigator.clipboard?.writeText(sku).catch(() => {});
    setCopiedSku(sku);
    window.setTimeout(() => setCopiedSku((prev) => (prev === sku ? null : prev)), 1600);
  };

  return (
    <section
      aria-label="Товарные позиции заявки"
      className="card-elevated overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
    >
      {/* Toolbar Header */}
      <div className="border-b border-slate-100 bg-gradient-to-b from-slate-50/70 to-white px-5 py-4.5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-slate-900">
                Спецификация заявки
              </h2>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/20">
                <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
                Подобрано {order.matchedCount} из {order.totalCount}
              </span>
              {order.pendingCount > 0 && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-inset ring-amber-600/25">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                  {order.pendingCount}{' '}
                  {pluralizeRu(
                    order.pendingCount,
                    'позиция в подборе',
                    'позиции в подборе',
                    'позиций в подборе',
                  )}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Сопоставление ваших позиций из заявки с подобранными товарами поставщика
            </p>
          </div>

          <a
            href={csvDownloadUrl}
            download={`specification-${order.number}.csv`}
            onClick={() => onNotify(`Спецификация specification-${order.number}.csv сохранена`)}
            className="no-print inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:self-auto"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Экспорт CSV
          </a>
        </div>

        {/* Dual-tone Progress Bar */}
        <div className="mt-3.5 flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Подобрано ${order.matchedCount} из ${order.totalCount} позиций`}
          >
            <div className="flex h-full w-full">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
              {order.pendingCount > 0 && (
                <div
                  className="h-full bg-amber-300/85 transition-all duration-300"
                  style={{ width: `${100 - progressPercent}%` }}
                />
              )}
            </div>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-600">
            {progressPercent}%
          </span>
        </div>

        {/* Filter Tabs + Search */}
        <div className="no-print mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'Все', count: order.totalCount },
                { id: 'matched', label: 'Подобрано', count: order.matchedCount },
                { id: 'pending', label: 'Ожидают подбора', count: order.pendingCount },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                      active
                        ? tab.id === 'pending' && tab.count > 0
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-slate-100 text-slate-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по товару или артикулу..."
              aria-label="Поиск по товарным позициям"
              className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty Search Result */}
      {filteredItems.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-700">Позиции не найдены</p>
          <p className="mt-1 text-xs text-slate-500">
            Попробуйте изменить запрос или сбросить фильтр.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setQuery('');
            }}
            className="mt-3 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Показать все позиции
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="w-12 py-3 pl-6 pr-2 text-center">№</th>
                  <th className="py-3 px-3">Запрос клиента → Предложение поставщика</th>
                  <th className="w-24 py-3 px-3 text-right">Кол-во</th>
                  <th className="w-28 py-3 px-3 text-right">Цена</th>
                  <th className="w-36 py-3 px-3 text-right">Сумма</th>
                  <th className="w-44 py-3 pl-3 pr-6">Отгрузка</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => (
                  <DesktopItemRow
                    key={item.id}
                    item={item}
                    orderTotalKopecks={order.matchedTotalKopecks}
                    isHighlighted={highlightedItemId === item.id}
                    copiedSku={copiedSku}
                    onCopySku={handleCopySku}
                  />
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200/90 bg-slate-50/90">
                  <td colSpan={2} className="py-3.5 pl-6 pr-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        {isFiltered
                          ? `Итого по фильтру (${filteredItems.length} из ${order.totalCount} поз.)`
                          : `Итого по оценённым позициям (${visibleSummary.matchedCount} из ${order.totalCount})`}
                      </span>
                      {visibleSummary.pendingCount > 0 && (
                        <span className="rounded-full bg-amber-100/90 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          + {visibleSummary.pendingCount} поз. без цены
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-600 whitespace-nowrap">
                    {visibleSummary.totalQty} шт.
                  </td>
                  <td className="py-3.5 px-3 text-right text-xs text-slate-400">—</td>
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    {visibleSummary.matchedCount === 0 ? (
                      <span className="text-xs font-semibold text-amber-900">Ожидает оценки</span>
                    ) : (
                      <span className="font-mono text-[15px] font-bold tabular-nums text-slate-950">
                        {formatRub(visibleSummary.matchedTotal)}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-[11px] text-slate-500">
                    {visibleSummary.pendingCount > 0
                      ? 'Предварительная сумма'
                      : 'Все строки учтены'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Mobile Bespoke Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {filteredItems.map((item) => (
              <MobileItemCard
                key={item.id}
                item={item}
                orderTotalKopecks={order.matchedTotalKopecks}
                isHighlighted={highlightedItemId === item.id}
                copiedSku={copiedSku}
                onCopySku={handleCopySku}
              />
            ))}
            <div className="flex items-center justify-between gap-3 bg-slate-50 px-4 py-3.5">
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  {isFiltered
                    ? `По фильтру (${filteredItems.length} из ${order.totalCount})`
                    : `По оценённым (${visibleSummary.matchedCount} из ${order.totalCount})`}
                </p>
                {visibleSummary.pendingCount > 0 && (
                  <p className="text-[11px] font-medium text-amber-800">
                    + {visibleSummary.pendingCount} поз. ожидает оценки
                  </p>
                )}
              </div>
              <div className="text-right">
                {visibleSummary.matchedCount === 0 ? (
                  <span className="text-xs font-semibold text-amber-900">Ожидает оценки</span>
                ) : (
                  <span className="font-mono text-base font-bold tabular-nums text-slate-950">
                    {formatRub(visibleSummary.matchedTotal)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Pending Items Explanation */}
      {order.pendingCount > 0 && (
        <div className="border-t border-amber-200/80 bg-amber-50/75 px-5 py-3.5 sm:px-6">
          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-amber-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              <span className="font-semibold">
                {order.pendingCount === 1
                  ? 'Позиция «Ожидает подбора» — не бесплатный товар и не ошибка.'
                  : `${order.pendingCount} ${pluralizeRu(order.pendingCount, 'позиция', 'позиции', 'позиций')} «Ожидает подбора» — не бесплатные товары и не ошибка.`}
              </span>{' '}
              Менеджер запрашивает наличие и актуальную цену у поставщиков. До завершения подбора{' '}
              {order.pendingCount === 1 ? 'она исключена' : 'они исключены'} из промежуточного итога
              и предварительного счёта.
            </p>
          </div>
        </div>
      )}

      {/* Shipping Waves Summary */}
      {order.shippingGroups.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Truck className="h-4 w-4 text-slate-500" />
              <span>Волны отгрузки по подобранным позициям</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {order.shippingGroups.map((group) => (
                <div
                  key={group.eta}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs shadow-2xs"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      group.eta.includes('Отгружено')
                        ? 'bg-emerald-500'
                        : group.eta.includes('5-7')
                          ? 'bg-indigo-500'
                          : 'bg-blue-500'
                    }`}
                  />
                  <span className="font-medium text-slate-800">{group.eta}</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono text-[11px] font-semibold text-slate-600">
                    {group.itemCount} поз.
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

interface ItemRowProps {
  item: OrderItem;
  orderTotalKopecks: number;
  isHighlighted: boolean;
  copiedSku: string | null;
  onCopySku: (sku: string) => void;
}

function DesktopItemRow({
  item,
  orderTotalKopecks,
  isHighlighted,
  copiedSku,
  onCopySku,
}: ItemRowProps) {
  const isPending = item.status === 'pending';
  const sku = item.supplierSku;
  const hasDifferentNaming =
    !isPending &&
    item.supplierName !== null &&
    item.supplierName.trim().toLowerCase() !== item.clientName.trim().toLowerCase();

  const costSharePct =
    !isPending && item.lineTotalKopecks !== null && orderTotalKopecks > 0
      ? Math.round((item.lineTotalKopecks / orderTotalKopecks) * 100)
      : 0;

  return (
    <tr
      id={`order-item-${item.id}`}
      className={`scroll-mt-24 align-top transition-colors ${
        isHighlighted
          ? 'bg-amber-100/80 ring-2 ring-inset ring-amber-400'
          : isPending
            ? 'bg-gradient-to-r from-amber-50/75 via-amber-50/35 to-white hover:from-amber-50'
            : 'bg-white hover:bg-slate-50/75'
      }`}
    >
      <td className="relative py-4 pl-6 pr-2 text-center">
        {isPending && (
          <span aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-1 bg-amber-400" />
        )}
        <span
          className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-semibold tabular-nums ${
            isPending ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-500'
          }`}
        >
          {item.id}
        </span>
      </td>

      <td className="py-4 px-3">
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Заявка
            </span>
            <p className="text-[13px] leading-snug text-slate-600">{item.clientName}</p>
          </div>

          {isPending ? (
            <div className="flex items-start gap-2">
              <CornerDownRight className="mt-1 h-3.5 w-3.5 shrink-0 text-amber-500" />
              <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/90 px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                  <span className="text-xs font-semibold text-amber-950">
                    Ожидает подбора поставщика
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-amber-900/85">
                  Запрашиваем наличие и цену. После подбора позиция попадёт в расчёт и обновлённый
                  счёт.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2">
              <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold leading-snug text-slate-900">
                  {item.supplierName}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {sku && (
                    <button
                      type="button"
                      onClick={() => onCopySku(sku)}
                      title="Скопировать артикул"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                    >
                      {copiedSku === sku ? (
                        <>
                          <Check className="h-2.5 w-2.5 text-emerald-600" />
                          <span className="text-emerald-700">Скопировано</span>
                        </>
                      ) : (
                        <>Арт. {sku}</>
                      )}
                    </button>
                  )}
                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                    Подобрано
                  </span>
                  {hasDifferentNaming && (
                    <span
                      title="Наименование поставщика отличается от формулировки в вашей заявке — соответствие параметров проверено менеджером"
                      className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                    >
                      <ArrowLeftRight className="h-2.5 w-2.5 text-slate-400" />
                      Сопоставлено с каталогом
                    </span>
                  )}
                  {item.isSimulatedMatch && (
                    <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200">
                      Демо-подбор
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </td>

      <td className="py-4 px-3 text-right font-mono text-[13px] font-semibold tabular-nums text-slate-800 whitespace-nowrap">
        {item.quantity}{' '}
        <span className="font-sans text-xs font-normal text-slate-500">{item.unit}</span>
      </td>

      <td className="py-4 px-3 text-right whitespace-nowrap">
        {isPending || item.unitPriceKopecks === null ? (
          <span className="inline-block rounded-md bg-amber-100/90 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            Уточняется
          </span>
        ) : (
          <span className="font-mono text-[13px] tabular-nums text-slate-700">
            {formatRub(item.unitPriceKopecks)}
          </span>
        )}
      </td>

      <td className="py-4 px-3 text-right whitespace-nowrap">
        {isPending || item.lineTotalKopecks === null ? (
          <div>
            <span className="text-xs font-semibold text-amber-900">Вне итога</span>
            <p className="text-[11px] text-amber-800/80">Ожидает цены</p>
          </div>
        ) : (
          <div className="flex flex-col items-end">
            <span className="font-mono text-[14px] font-bold tabular-nums text-slate-900">
              {formatRub(item.lineTotalKopecks)}
            </span>
            {orderTotalKopecks > 0 && (
              <div
                className="no-print mt-1.5 flex items-center gap-1.5"
                title={`Доля позиции в текущем итоге: ${costSharePct}%`}
              >
                <div className="h-1 w-14 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-500/75"
                    style={{ width: `${Math.max(6, costSharePct)}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] tabular-nums text-slate-400">
                  {costSharePct}%
                </span>
              </div>
            )}
          </div>
        )}
      </td>

      <td className="py-4 pl-3 pr-6">
        <span
          className={`inline-flex items-start gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium leading-snug ring-1 ring-inset ${shippingBadgeStyle(
            item.shippingEta,
          )}`}
        >
          {isPending ? (
            <>
              <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>После подбора</span>
            </>
          ) : (
            <>
              <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-75" />
              <span>{item.shippingEta}</span>
            </>
          )}
        </span>
      </td>
    </tr>
  );
}

function MobileItemCard({
  item,
  isHighlighted,
  copiedSku,
  onCopySku,
}: ItemRowProps) {
  const isPending = item.status === 'pending';
  const sku = item.supplierSku;

  return (
    <article
      id={`order-item-mobile-${item.id}`}
      className={`relative scroll-mt-24 p-4 transition-colors ${
        isHighlighted
          ? 'bg-amber-100/80 pl-5 ring-2 ring-inset ring-amber-400'
          : isPending
            ? 'bg-amber-50/50 pl-5'
            : 'bg-white'
      }`}
    >
      {isPending && (
        <span aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-1 bg-amber-400" />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-semibold text-slate-600">
            {item.id}
          </span>
          {isPending ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
              Ожидает подбора
            </span>
          ) : (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Подобрано
            </span>
          )}
          {item.isSimulatedMatch && (
            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
              Демо-подбор
            </span>
          )}
        </div>

        {sku && (
          <button
            type="button"
            onClick={() => onCopySku(sku)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600"
          >
            {copiedSku === sku ? 'Скопировано' : sku}
          </button>
        )}
      </div>

      <div className="mt-3 space-y-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Ваш запрос в заявке
          </span>
          <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{item.clientName}</p>
        </div>

        {isPending ? (
          <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-2.5">
            <p className="text-xs font-semibold text-amber-950">Подбираем товар у поставщиков</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-amber-900">
              Уточняем наличие и цену. Позиция не включена в итоговую сумму.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              Предложение поставщика
            </span>
            <p className="mt-0.5 text-sm font-semibold leading-snug text-slate-900">
              {item.supplierName}
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3 border-t border-slate-100 pt-2.5">
        <div className="text-xs text-slate-600">
          <span className="font-mono font-semibold tabular-nums text-slate-900">
            {item.quantity} {item.unit}
          </span>
          {!isPending && item.unitPriceKopecks !== null ? (
            <span className="text-slate-500">
              {' '}
              × <span className="font-mono tabular-nums">{formatRub(item.unitPriceKopecks)}</span>
            </span>
          ) : (
            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
              Цена уточняется
            </span>
          )}
        </div>

        <div className="text-right">
          {isPending || item.lineTotalKopecks === null ? (
            <span className="text-xs font-semibold text-amber-900">Вне итога</span>
          ) : (
            <span className="font-mono text-base font-bold tabular-nums text-slate-900">
              {formatRub(item.lineTotalKopecks)}
            </span>
          )}
        </div>
      </div>

      <div className="mt-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${shippingBadgeStyle(
            item.shippingEta,
          )}`}
        >
          {isPending ? (
            <>
              <Clock3 className="h-3 w-3" />
              Срок отгрузки уточняется после подбора
            </>
          ) : (
            <>
              <Truck className="h-3 w-3 opacity-75" />
              {item.shippingEta}
            </>
          )}
        </span>
      </div>
    </article>
  );
}
