import { useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  Eye,
  FileText,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { formatFileSize, formatRub, pluralizeRu } from '../../shared/money.js';
import type { OrderViewModel } from '../../shared/types.js';

interface SidebarPanelProps {
  order: OrderViewModel;
  onOpenInvoicePreview: () => void;
  onDownloadInvoice: () => void;
  onJumpToItem: (itemId: number) => void;
}

export function SidebarPanel({
  order,
  onOpenInvoicePreview,
  onDownloadInvoice,
  onJumpToItem,
}: SidebarPanelProps) {
  const [copiedRequisites, setCopiedRequisites] = useState(false);

  const pendingItems = order.items.filter((i) => i.status === 'pending');
  const firstPending = pendingItems[0];

  const handleCopyRequisites = () => {
    const text = `${order.payer.name}, ИНН ${order.payer.inn}, КПП ${order.payer.kpp}, ${order.payer.address}, ${order.payer.email}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedRequisites(true);
    window.setTimeout(() => setCopiedRequisites(false), 1800);
  };

  return (
    <aside className="space-y-5 lg:sticky lg:top-6">
      {/* Card 1: Financial Summary & Invoice */}
      <section
        aria-label="Финансовый итог и счёт"
        className="card-elevated overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
      >
        <div className="border-b border-slate-100 bg-gradient-to-b from-slate-50/80 to-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {order.matchedCount === 0
                ? 'Стоимость заявки'
                : order.isTotalPreliminary
                  ? 'Предварительный итог'
                  : 'Итого по заявке'}
            </h2>
            {order.isTotalPreliminary && order.matchedCount > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-600/20">
                Может измениться
              </span>
            ) : !order.isTotalPreliminary ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/20">
                <CheckCircle2 className="h-3 w-3" />
                Все позиции учтены
              </span>
            ) : null}
          </div>

          <div className="mt-3">
            {order.matchedCount === 0 ? (
              <div>
                <p className="text-2xl font-bold tracking-tight text-slate-400">Ожидает расчёта</p>
                <p className="mt-1 text-xs text-slate-500">
                  Ни одна из {order.totalCount} позиций ещё не оценена поставщиками
                </p>
              </div>
            ) : (
              <div>
                <p className="font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900">
                  {formatRub(order.matchedTotalKopecks)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Точно:{' '}
                  <span className="font-mono font-semibold tabular-nums text-slate-700">
                    {formatRub(order.matchedTotalKopecks, { alwaysShowKopecks: true })}
                  </span>{' '}
                  · по {order.matchedCount} из {order.totalCount} поз.
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Учебная сумма; отдельное начисление НДС не предусмотрено
                </p>
              </div>
            )}
          </div>

          {order.pendingCount > 0 && (
            <div className="mt-4 rounded-xl border border-amber-200/90 bg-amber-50/85 p-3.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="text-xs leading-relaxed text-amber-950">
                  <p className="font-semibold">Почему итог ещё не окончательный?</p>
                  {order.pendingCount === 1 && firstPending ? (
                    <>
                      <p className="mt-1 text-amber-900/90">
                        Позиция №{firstPending.id} («{firstPending.clientName}»,{' '}
                        {firstPending.quantity} {firstPending.unit}) ожидает подбора и{' '}
                        <span className="font-semibold">не включена в текущую сумму</span>. После её
                        оценки итог увеличится, а мы выпустим обновлённый счёт.
                      </p>
                      <button
                        type="button"
                        onClick={() => onJumpToItem(firstPending.id)}
                        className="no-print mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-amber-900 underline decoration-amber-400 underline-offset-2 transition hover:text-amber-950"
                      >
                        <ArrowDownLeft className="h-3 w-3" />
                        Показать позицию №{firstPending.id} в спецификации
                      </button>
                    </>
                  ) : (
                    <p className="mt-1 text-amber-900/90">
                      {order.pendingCount}{' '}
                      {pluralizeRu(order.pendingCount, 'позиция', 'позиции', 'позиций')} ещё в
                      подборе и не учтены в сумме. После оценки всех строк итоговая стоимость
                      пересчитается автоматически.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Invoice Document Block */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Счёт на оплату
            </h3>
            {order.invoice.isAvailable && (
              <span className="font-mono text-[11px] font-medium text-slate-500">
                PDF · {formatFileSize(order.invoice.fileSizeBytes)}
              </span>
            )}
          </div>

          {order.invoice.isAvailable ? (
            <div className="mt-3">
              <div className="flex items-start gap-3 rounded-xl border border-slate-200/90 bg-slate-50/90 p-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-200/80">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-sm font-semibold text-slate-900">
                      Счёт <span className="font-mono">{order.invoice.number}</span>
                    </p>
                    {order.meta.invoiceDownloadCount > 0 && (
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                        Скачан: {order.meta.invoiceDownloadCount}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600">
                    {order.invoice.scopeNote}
                  </p>
                </div>
              </div>

              <div className="no-print mt-3.5 flex flex-col gap-2">
                <a
                  href={order.invoice.downloadUrl}
                  download={order.invoice.filename}
                  onClick={onDownloadInvoice}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40"
                >
                  <Download className="h-4 w-4" />
                  Скачать счёт PDF
                </a>

                <button
                  type="button"
                  onClick={onOpenInvoicePreview}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20"
                >
                  <Eye className="h-3.5 w-3.5 text-slate-500" />
                  Открыть предпросмотр PDF
                </button>
              </div>

              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{order.invoice.note}</span>
              </p>
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/75 p-4">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <p className="text-xs font-semibold text-slate-700">Счёт ещё не сформирован</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {order.invoice.unavailableReason}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled
                className="mt-3 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-500"
              >
                <Clock3 className="h-3.5 w-3.5" />
                Скачать счёт PDF (ожидается)
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Card 2: Payer & Supplier Requisites */}
      <section
        aria-label="Реквизиты плательщика и поставщика"
        className="card-elevated rounded-2xl border border-slate-200/90 bg-white p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Building2 className="h-3.5 w-3.5 text-slate-400" />
            Реквизиты плательщика
          </h2>
          <button
            type="button"
            onClick={handleCopyRequisites}
            className="no-print inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            {copiedRequisites ? (
              <>
                <Check className="h-3 w-3 text-emerald-600" />
                <span className="text-emerald-700">Скопировано</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Копировать
              </>
            )}
          </button>
        </div>

        <div className="mt-3">
          <p className="text-[15px] font-semibold text-slate-900">{order.payer.name}</p>

          <dl className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3 text-xs">
            <div>
              <dt className="text-[11px] text-slate-500">ИНН</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {order.payer.inn}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">КПП</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {order.payer.kpp}
              </dd>
            </div>
          </dl>

          <div className="mt-3 space-y-2 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{order.payer.address}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <a
                href={`mailto:${order.payer.email}`}
                className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
              >
                {order.payer.email}
              </a>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Поставщик по счёту
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-800">{order.supplier.name}</p>
          </div>

          {order.payer.isFictional && (
            <p className="mt-3 rounded-xl bg-slate-100/80 px-3 py-2 text-[11px] leading-snug text-slate-500">
              {order.payer.note}
            </p>
          )}
        </div>
      </section>
    </aside>
  );
}
