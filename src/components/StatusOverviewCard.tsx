import { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  CircleDot,
  Clock3,
  Copy,
  CreditCard,
  GitBranch,
  Sparkles,
} from 'lucide-react';
import {
  PAYMENT_STATUS_CONFIG,
  PAYMENT_STEPS,
  PROCESSING_STATUS_CONFIG,
  PROCESSING_STEPS,
} from '../domain/statuses';
import type { OrderViewModel } from '../domain/types';

interface StatusOverviewCardProps {
  order: OrderViewModel;
  onOpenStatusGuide: () => void;
}

function toneBadgeClasses(tone: 'neutral' | 'info' | 'warning' | 'success'): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-50 text-emerald-800 ring-emerald-600/20';
    case 'warning':
      return 'bg-amber-50 text-amber-800 ring-amber-600/25';
    case 'info':
      return 'bg-blue-50 text-blue-800 ring-blue-600/20';
    case 'neutral':
      return 'bg-slate-100 text-slate-700 ring-slate-500/15';
  }
}

function toneDotClasses(tone: 'neutral' | 'info' | 'warning' | 'success'): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-500';
    case 'warning':
      return 'bg-amber-500';
    case 'info':
      return 'bg-blue-600';
    case 'neutral':
      return 'bg-slate-400';
  }
}

export function StatusOverviewCard({ order, onOpenStatusGuide }: StatusOverviewCardProps) {
  const [copiedOrderNum, setCopiedOrderNum] = useState(false);

  const procConfig = PROCESSING_STATUS_CONFIG[order.processingStatus];
  const payConfig = PAYMENT_STATUS_CONFIG[order.paymentStatus];

  const handleCopyNumber = () => {
    navigator.clipboard?.writeText(order.number).catch(() => {});
    setCopiedOrderNum(true);
    window.setTimeout(() => setCopiedOrderNum(false), 1800);
  };

  return (
    <section
      aria-label="Статус и этапы обработки заявки"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      {/* Hero Header */}
      <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
                Заявка <span className="font-mono">№{order.number}</span>
              </h1>
              <button
                type="button"
                onClick={handleCopyNumber}
                title="Скопировать номер заявки"
                className="no-print inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {copiedOrderNum ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span className="sr-only sm:not-sr-only">Копировать</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 sm:gap-x-4 sm:text-[13px]">
              <span>от {order.createdAtLabel}</span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                •
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                Обновлено: {order.updatedAtLabel}
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                •
              </span>
              <span className="font-medium text-slate-700">{order.payer.name}</span>
            </div>
          </div>

          {/* Two Explicitly Separated Status Badges: Processing vs Payment */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Обработка
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${toneBadgeClasses(
                  procConfig.tone,
                )}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${toneDotClasses(procConfig.tone)}`} />
                {procConfig.label}
                {order.processingStatus === 'partially_quoted' && (
                  <span className="font-mono text-[11px] opacity-80">
                    ({order.matchedCount}/{order.totalCount})
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Оплата
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${toneBadgeClasses(
                  payConfig.tone,
                )}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${toneDotClasses(payConfig.tone)}`} />
                {payConfig.label}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dual-Track Progress Visualization */}
      <div className="grid gap-5 border-b border-slate-100 px-5 py-5 sm:px-6 xl:grid-cols-12 xl:gap-6">
        {/* Track 1: Order Processing Pipeline (8 cols) */}
        <div className="xl:col-span-8">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Этапы обработки заявки
              </h2>
              <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                Подобрано {order.matchedCount} из {order.totalCount}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenStatusGuide}
              aria-label="Как работают статусы"
              className="no-print inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-600 transition hover:text-blue-700"
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>Схема</span>
              <span className="hidden sm:inline">статусов</span>
            </button>
          </div>

          {/* Desktop Horizontal Stepper */}
          <ol className="hidden grid-cols-5 gap-2 sm:grid">
            {PROCESSING_STEPS.map((step, index) => {
              const isCompleted =
                index < procConfig.stepIndex ||
                (order.processingStatus === 'completed' && index === procConfig.stepIndex);
              const isCurrent =
                index === procConfig.stepIndex && order.processingStatus !== 'completed';
              const isPartial = isCurrent && procConfig.isPartialAtStep;

              return (
                <li key={step.id} className="relative flex flex-col">
                  {/* Connector line */}
                  {index < PROCESSING_STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={`absolute left-8 right-0 top-3.5 h-[2px] ${
                        index < procConfig.stepIndex
                          ? 'bg-emerald-500'
                          : isPartial
                            ? 'bg-gradient-to-r from-amber-400 to-slate-200'
                            : 'bg-slate-200'
                      }`}
                    />
                  )}

                  <div className="relative z-10 flex items-center gap-2">
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition ${
                        isCompleted
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : isPartial
                            ? 'border-amber-500 bg-amber-50 text-amber-700 ring-4 ring-amber-500/15'
                            : isCurrent
                              ? 'border-blue-600 bg-blue-600 text-white ring-4 ring-blue-600/15'
                              : 'border-slate-300 bg-white text-slate-400'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      ) : isPartial ? (
                        <Clock3 className="h-3.5 w-3.5" />
                      ) : isCurrent ? (
                        <CircleDot className="h-3.5 w-3.5" />
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 pr-2">
                    <p
                      className={`text-xs font-semibold leading-snug ${
                        isCompleted
                          ? 'text-slate-900'
                          : isPartial
                            ? 'text-amber-800'
                            : isCurrent
                              ? 'text-blue-700'
                              : 'text-slate-400'
                      }`}
                    >
                      {step.title}
                    </p>
                    {isPartial && (
                      <span className="mt-1 inline-block rounded bg-amber-100/90 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Частично: {order.matchedCount}/{order.totalCount}
                      </span>
                    )}
                    {isCurrent && !isPartial && (
                      <span className="mt-1 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                        Текущий этап
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Mobile Compact Stepper */}
          <ol className="space-y-2.5 sm:hidden">
            {PROCESSING_STEPS.map((step, index) => {
              const isCompleted =
                index < procConfig.stepIndex ||
                (order.processingStatus === 'completed' && index === procConfig.stepIndex);
              const isCurrent =
                index === procConfig.stepIndex && order.processingStatus !== 'completed';
              const isPartial = isCurrent && procConfig.isPartialAtStep;

              return (
                <li key={step.id} className="flex items-center gap-3">
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                      isCompleted
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : isPartial
                          ? 'border-amber-500 bg-amber-50 text-amber-700'
                          : isCurrent
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {isCompleted ? <Check className="h-3 w-3 stroke-[2.5]" /> : index + 1}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-medium ${
                        isCompleted
                          ? 'text-slate-800'
                          : isPartial
                            ? 'font-semibold text-amber-800'
                            : isCurrent
                              ? 'font-semibold text-blue-700'
                              : 'text-slate-400'
                      }`}
                    >
                      {step.title}
                    </span>
                    {isPartial && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        {order.matchedCount} из {order.totalCount}
                      </span>
                    )}
                    {isCurrent && !isPartial && (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                        Сейчас
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Track 2: Independent Payment Track (4 cols) */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/75 p-4 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <CreditCard className="h-3.5 w-3.5 text-slate-400" />
              Контур оплаты
            </h2>
            <span className="text-[11px] text-slate-500">Отдельно от подбора</span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {PAYMENT_STEPS.map((pStep, idx) => {
              const isDone =
                idx < payConfig.stepIndex ||
                (order.paymentStatus === 'paid' && idx === payConfig.stepIndex);
              const isActive = idx === payConfig.stepIndex && order.paymentStatus !== 'paid';

              return (
                <div key={pStep.id} className="flex flex-col gap-1.5">
                  <div
                    className={`h-1.5 w-full rounded-full ${
                      isDone
                        ? 'bg-emerald-500'
                        : isActive
                          ? payConfig.tone === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                          : 'bg-slate-200'
                    }`}
                  />
                  <span
                    className={`text-[11px] leading-tight ${
                      isDone
                        ? 'font-medium text-emerald-800'
                        : isActive
                          ? 'font-semibold text-slate-900'
                          : 'text-slate-400'
                    }`}
                  >
                    {pStep.title}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600">{payConfig.description}</p>
        </div>
      </div>

      {/* Buyer Guidance: What's happening / Action required / What's next */}
      <div
        className={`grid gap-4 px-5 py-4 sm:px-6 md:grid-cols-3 ${
          order.guidance.actionRequired
            ? 'bg-gradient-to-r from-amber-50/50 via-white to-blue-50/40'
            : 'bg-slate-50/40'
        }`}
      >
        {/* 1. What is happening now */}
        <div className="flex gap-3">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Что происходит сейчас
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-700">
              {order.guidance.whatIsHappening}
            </p>
          </div>
        </div>

        {/* 2. Action from buyer */}
        <div className="flex gap-3">
          <div
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              order.guidance.actionRequired
                ? 'bg-amber-100 text-amber-700'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {order.guidance.actionRequired ? (
              <Clock3 className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                От покупателя
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  order.guidance.actionRequired
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {order.guidance.actionBadge}
              </span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-700">
              {order.guidance.actionInstruction}
            </p>
          </div>
        </div>

        {/* 3. What happens next */}
        <div className="flex gap-3">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <ArrowRight className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Что будет дальше
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-700">
              {order.guidance.whatHappensNext}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
