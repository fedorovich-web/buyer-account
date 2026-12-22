import { useRef } from 'react';
import { ArrowRight, CreditCard, Database, GitBranch, Layers, X } from 'lucide-react';
import { PAYMENT_STATUS_CONFIG, PROCESSING_STATUS_CONFIG } from '../../shared/statuses.js';
import type { PaymentStatusId, ProcessingStatusId } from '../../shared/types.js';
import { useDialogFocus } from '../hooks/useDialogFocus.js';

interface StatusGuideModalProps {
  onClose: () => void;
}

const PROCESSING_ORDER: readonly ProcessingStatusId[] = [
  'received',
  'sourcing',
  'partially_quoted',
  'quoted',
  'fulfillment',
  'completed',
];

const PAYMENT_ORDER: readonly PaymentStatusId[] = ['not_issued', 'unpaid', 'paid'];

export function StatusGuideModal({ onClose }: StatusGuideModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <GitBranch className="h-4 w-4" />
            </div>
            <div>
              <h2 id="status-guide-title" className="text-base font-semibold text-slate-900">
                Модель статусов и архитектура данных
              </h2>
              <p className="text-xs text-slate-500">
                Разделение обработки заявки и оплаты + хранение в SQLite
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-5 sm:p-6">
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-700">
            <p className="font-semibold text-slate-900">
              Ключевой принцип B2B-закупок: два ортогональных статуса
            </p>
            <p className="mt-1">
              В торговых компаниях подбор номенклатуры и расчёты с бухгалтерией движутся
              независимо. В учебном кейсе <span className="font-mono">№853933</span> менеджер уже
              подобрал 9 из 10 позиций и выпустил предварительный счёт, пока 10-я позиция ещё
              ищется у поставщиков. Разделение контуров исключает потерю важного контекста.
            </p>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Layers className="h-3.5 w-3.5 text-blue-600" />
              Контур 1 — Обработка заявки
            </h3>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {PROCESSING_ORDER.map((statusId) => {
                const cfg = PROCESSING_STATUS_CONFIG[statusId];
                return (
                  <div
                    key={statusId}
                    className="flex flex-col gap-1.5 p-3.5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{cfg.label}</span>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                          {statusId}
                        </code>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {cfg.buyerExplanation}
                      </p>
                    </div>
                    {cfg.allowedNext.length > 0 && (
                      <div className="flex shrink-0 flex-wrap items-center gap-1 text-[11px] text-slate-500 sm:pl-4">
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                        {cfg.allowedNext.map((nextId) => (
                          <span
                            key={nextId}
                            className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700"
                          >
                            {PROCESSING_STATUS_CONFIG[nextId].shortLabel}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <CreditCard className="h-3.5 w-3.5 text-emerald-600" />
              Контур 2 — Статус оплаты
            </h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {PAYMENT_ORDER.map((payId) => {
                const cfg = PAYMENT_STATUS_CONFIG[payId];
                return (
                  <div
                    key={payId}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <p className="text-xs font-semibold text-slate-900">{cfg.label}</p>
                    <code className="mt-0.5 inline-block font-mono text-[10px] text-slate-500">
                      {payId}
                    </code>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {cfg.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-4 text-xs leading-relaxed text-slate-600">
            <p className="flex items-center gap-1.5 font-semibold text-slate-900">
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              Серверная часть: Fastify + SQLite (node:sqlite)
            </p>
            <p className="mt-1">
              Заявка, товарные позиции, счета и журнал событий хранятся в нормализованной БД SQLite
              (<code className="font-mono text-[11px]">orders</code>,{' '}
              <code className="font-mono text-[11px]">order_items</code>,{' '}
              <code className="font-mono text-[11px]">order_invoices</code>,{' '}
              <code className="font-mono text-[11px]">order_events</code>). Скачивание PDF-счёта
              и сообщения менеджеру проходят через REST API и фиксируются в аудит-логе БД.
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50/80 px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
