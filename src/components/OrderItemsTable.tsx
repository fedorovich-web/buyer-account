import { useMemo, useState } from 'react';
import {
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
import { buildSpecificationCsv, formatRub, pluralizeRu } from '../domain/formatters';
import type { OrderItem, OrderViewModel } from '../domain/types';

interface OrderItemsTableProps {
  order: OrderViewModel;
  onNotify: (message: string) => void;
}

type FilterMode = 'all' | 'matched' | 'pending';

function shippingBadgeStyle(eta: string | null): string {
  if (!eta) return 'bg-amber-50 text-amber-800 ring-amber-600/20';
  if (eta.includes('Отгружено')) return 'bg-emerald-50 text-emerald-800 ring-emerald-600/20';
  if (eta.includes('5-7')) return 'bg-indigo-50 text-indigo-800 ring-indigo-600/20';
  return 'bg-slate-100 text-slate-700 ring-slate-500/15';
}

export function OrderItemsTable({ order, onNotify }: OrderItemsTableProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [copiedSku, setCopiedSku] = useState<string | null>(null);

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

  const progressPercent = Math.round((order.matchedCount / order.totalCount) * 100);

  const handleCopySku = (sku: string) => {
    navigator.clipboard?.writeText(sku).catch(() => {});
    setCopiedSku(sku);
    window.setTimeout(() => setCopiedSku((prev) => (prev === sku ? null : prev)), 1600);
  };

  const handleExportCsv = () => {
    const csvContent = buildSpecificationCsv(order);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `specification-${order.number}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify(`Спецификация specification-${order.number}.csv сохранена`);
  };

  return (
    <section
      aria-label="Товарные позиции заявки"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      {/* Header & Progress Bar */}
      <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold tracking-tight text-slate-900">
                Товарные позиции
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
                Подобрано {order.matchedCount} из {order.totalCount}
              </span>
              {order.pendingCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                  <Clock3 className="h-3.5 w-3.5 text-amber-600" />
                  {order.pendingCount}{' '}
                  {pluralizeRu(order.pendingCount, 'позиция в подборе', 'позиции в подборе', 'позиций в подборе')}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Для каждой строки показано ваше исходное наименование из заявки и сопоставленный товар поставщика
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="no-print inline-flex cursor-pointer items-center justify-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:self-auto"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Выгрузить CSV
          </button>
        </div>

        {/* Visual Progress Bar */}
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
                  className="h-full bg-amber-300/80 transition-all duration-300"
                  style={{ width: `${100 - progressPercent}%` }}
                />
              )}
            </div>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-600">
            {progressPercent}%
          </span>
        </div>

        {/* Filter Tabs & Search */}
        <div className="no-print mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100/90 p-1">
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
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] tabular-nums ${
                      active
                        ? tab.id === 'pending' && tab.count > 0
                          ? 'bg-amber-100 text-amber-800'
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
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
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
          <p className="text-sm font-medium text-slate-700">Позиции по заданному фильтру не найдены</p>
          <p className="mt-1 text-xs text-slate-500">
            Попробуйте сбросить поиск или переключить вкладку фильтра.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setQuery('');
            }}
            className="mt-3 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Показать все позиции
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="w-11 py-3 pl-6 pr-2 text-center">№</th>
                  <th className="py-3 px-3">Запрос клиента → Предложение поставщика</th>
                  <th className="w-24 py-3 px-3 text-right">Кол-во</th>
                  <th className="w-28 py-3 px-3 text-right">Цена</th>
                  <th className="w-32 py-3 px-3 text-right">Сумма</th>
                  <th className="w-44 py-3 pl-3 pr-6">Отгрузка</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => (
                  <DesktopItemRow
                    key={item.id}
                    item={item}
                    copiedSku={copiedSku}
                    onCopySku={handleCopySku}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Bespoke Card List View */}
          <div className="divide-y divide-slate-100 md:hidden">
            {filteredItems.map((item) => (
              <MobileItemCard
                key={item.id}
                item={item}
                copiedSku={copiedSku}
                onCopySku={handleCopySku}
              />
            ))}
          </div>
        </>
      )}

      {/* Pending Items Explanation Banner (shown whenever any item awaits sourcing) */}
      {order.pendingCount > 0 && (
        <div className="border-t border-amber-200/70 bg-amber-50/60 px-5 py-3.5 sm:px-6">
          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              <span className="font-semibold">
                {order.pendingCount === 1
                  ? 'Позиция в статусе «Ожидает подбора» — это не ошибка и не бесплатный товар.'
                  : `${order.pendingCount} ${pluralizeRu(order.pendingCount, 'позиция', 'позиции', 'позиций')} в статусе «Ожидает подбора» не являются бесплатными и не означают ошибку.`}
              </span>{' '}
              Менеджер запрашивает наличие и актуальную цену у поставщиков. До завершения подбора{' '}
              {order.pendingCount === 1 ? 'она не включена' : 'они не включены'} в промежуточный итог и предварительный счёт.
            </p>
          </div>
        </div>
      )}

      {/* Shipping Waves Overview Footer */}
      {order.shippingGroups.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Truck className="h-4 w-4 text-slate-500" />
              <span>Сводка сроков отгрузки по подобранным позициям</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {order.shippingGroups.map((group) => (
                <div
                  key={group.eta}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      group.eta.includes('Отгружено')
                        ? 'bg-emerald-500'
                        : group.eta.includes('5-7')
                          ? 'bg-indigo-500'
                          : 'bg-slate-400'
                    }`}
                  />
                  <span className="font-medium text-slate-800">{group.eta}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600">
                    {group.itemCount} {pluralizeRu(group.itemCount, 'поз.', 'поз.', 'поз.')}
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
  copiedSku: string | null;
  onCopySku: (sku: string) => void;
}

function DesktopItemRow({ item, copiedSku, onCopySku }: ItemRowProps) {
  const isPending = item.status === 'pending';

  return (
    <tr
      className={`align-top transition-colors ${
        isPending
          ? 'bg-amber-50/40 hover:bg-amber-50/70'
          : 'bg-white hover:bg-slate-50/70'
      }`}
    >
      {/* Row # with semantic left accent for pending */}
      <td
        className={`relative py-4 pl-6 pr-2 text-center font-mono text-xs font-medium tabular-nums ${
          isPending ? 'text-amber-800' : 'text-slate-400'
        }`}
      >
        {isPending && (
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-0 top-0 w-1 bg-amber-400"
          />
        )}
        {item.id}
      </td>

      {/* Client Request <-> Supplier Match */}
      <td className="py-4 px-3">
        <div className="space-y-1.5">
          {/* Original client request */}
          <div className="flex items-start gap-2">
            <span className="mt-0.5 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Заявка
            </span>
            <p className="text-[13px] leading-snug text-slate-600">{item.clientName}</p>
          </div>

          {/* Supplier proposal OR pending state */}
          {isPending ? (
            <div className="flex items-start gap-2 pt-0.5">
              <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              <div className="rounded-lg border border-dashed border-amber-300/90 bg-amber-50/90 px-2.5 py-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900">
                    <Clock3 className="h-3.5 w-3.5 text-amber-600" />
                    Ожидает подбора поставщика
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800/90">
                  Подбираем аналог и уточняем наличие. После оценки строка и итог обновятся.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2">
              <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <p className="text-[14px] font-medium leading-snug text-slate-900">
                  {item.supplierName}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {item.supplierSku && (
                    <button
                      type="button"
                      onClick={() => onCopySku(item.supplierSku!)}
                      title="Нажмите, чтобы скопировать артикул"
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                    >
                      {copiedSku === item.supplierSku ? (
                        <>
                          <Check className="h-2.5 w-2.5 text-emerald-600" />
                          <span className="text-emerald-700">Скопировано</span>
                        </>
                      ) : (
                        <>Арт. {item.supplierSku}</>
                      )}
                    </button>
                  )}
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                    Подобрано
                  </span>
                  {item.isSimulatedMatch && (
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 ring-1 ring-inset ring-blue-200">
                      Демо-подбор
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </td>

      {/* Quantity */}
      <td className="py-4 px-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-800 whitespace-nowrap">
        {item.quantity} <span className="font-sans text-xs font-normal text-slate-500">{item.unit}</span>
      </td>

      {/* Unit Price */}
      <td className="py-4 px-3 text-right whitespace-nowrap">
        {isPending || item.unitPriceKopecks === null ? (
          <span className="inline-block rounded-md bg-amber-100/80 px-2 py-0.5 text-[11px] font-medium text-amber-800">
            Уточняется
          </span>
        ) : (
          <span className="font-mono text-[13px] tabular-nums text-slate-700">
            {formatRub(item.unitPriceKopecks)}
          </span>
        )}
      </td>

      {/* Line Total */}
      <td className="py-4 px-3 text-right whitespace-nowrap">
        {isPending || item.lineTotalKopecks === null ? (
          <div className="text-right">
            <span className="text-xs font-medium text-amber-800">Вне итога</span>
            <p className="text-[11px] text-amber-700/80">Ожидает цены</p>
          </div>
        ) : (
          <span className="font-mono text-[14px] font-semibold tabular-nums text-slate-900">
            {formatRub(item.lineTotalKopecks)}
          </span>
        )}
      </td>

      {/* Shipping ETA */}
      <td className="py-4 pl-3 pr-6">
        <span
          className={`inline-flex items-start gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium leading-snug ring-1 ring-inset ${shippingBadgeStyle(
            item.shippingEta,
          )}`}
        >
          {isPending ? (
            <>
              <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Уточняется после подбора</span>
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

function MobileItemCard({ item, copiedSku, onCopySku }: ItemRowProps) {
  const isPending = item.status === 'pending';

  return (
    <article
      className={`relative p-4 ${
        isPending ? 'bg-amber-50/45 pl-5' : 'bg-white'
      }`}
    >
      {isPending && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 top-0 w-1 bg-amber-400"
        />
      )}

      {/* Top metadata row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-slate-400">#{item.id}</span>
          {isPending ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              <Clock3 className="h-3 w-3" />
              Ожидает подбора
            </span>
          ) : (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              Подобрано
            </span>
          )}
          {item.isSimulatedMatch && (
            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
              Демо-подбор
            </span>
          )}
        </div>

        {item.supplierSku && (
          <button
            type="button"
            onClick={() => onCopySku(item.supplierSku!)}
            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600"
          >
            {copiedSku === item.supplierSku ? 'Скопировано' : item.supplierSku}
          </button>
        )}
      </div>

      {/* Request -> Proposal */}
      <div className="mt-2.5 space-y-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Ваш запрос в заявке
          </span>
          <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{item.clientName}</p>
        </div>

        {isPending ? (
          <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-2.5">
            <p className="text-xs font-semibold text-amber-900">
              Подбираем товар у поставщиков
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">
              Уточняем наличие и цену. Позиция временно не включена в итоговую сумму.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              Предложение поставщика
            </span>
            <p className="mt-0.5 text-sm font-medium leading-snug text-slate-900">
              {item.supplierName}
            </p>
          </div>
        )}
      </div>

      {/* Pricing & Quantity Strip */}
      <div className="mt-3 flex items-end justify-between gap-3 border-t border-slate-100 pt-2.5">
        <div className="text-xs text-slate-600">
          <span className="font-mono font-medium tabular-nums text-slate-900">
            {item.quantity} {item.unit}
          </span>
          {!isPending && item.unitPriceKopecks !== null ? (
            <span className="text-slate-500">
              {' '}
              × <span className="font-mono tabular-nums">{formatRub(item.unitPriceKopecks)}</span>
            </span>
          ) : (
            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
              Цена уточняется
            </span>
          )}
        </div>

        <div className="text-right">
          {isPending || item.lineTotalKopecks === null ? (
            <span className="text-xs font-medium text-amber-800">Не в итоге</span>
          ) : (
            <span className="font-mono text-base font-semibold tabular-nums text-slate-900">
              {formatRub(item.lineTotalKopecks)}
            </span>
          )}
        </div>
      </div>

      {/* Shipping ETA */}
      <div className="mt-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ring-1 ring-inset ${shippingBadgeStyle(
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
