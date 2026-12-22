import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDot,
  Clock3,
  CreditCard,
  GitBranch,
  Sparkles,
} from 'lucide-react';
import {
  PAYMENT_STATUS_CONFIG,
  PAYMENT_STEPS,
  PROCESSING_STATUS_CONFIG,
  PROCESSING_STEPS,
} from '../../shared/statuses.js';
import type { OrderViewModel } from '../../shared/types.js';

interface LifecyclePanelProps {
  order: OrderViewModel;
  onOpenStatusGuide: () => void;
}

export function LifecyclePanel({ order, onOpenStatusGuide }: LifecyclePanelProps) {
  const procConfig = PROCESSING_STATUS_CONFIG[order.processingStatus];
  const payConfig = PAYMENT_STATUS_CONFIG[order.paymentStatus];

  return (
    <section
      aria-label="Этапы обработки и дальнейшие шаги"
      className="card-elevated overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
    >
      {/* Dual-Track Stepper */}
      <div className="grid gap-6 border-b border-slate-100 p-5 sm:p-6 xl:grid-cols-12">
        {/* Track 1: Order Processing */}
        <div className="xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Этапы обработки заявки
              </h2>
              <span className="whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                {order.matchedCount} из {order.totalCount} подобрано
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenStatusGuide}
              aria-label="Открыть схему статусов"
              className="no-print inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-600 transition hover:text-blue-700"
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>Схема статусов</span>
            </button>
          </div>

          {/* Desktop 5-step horizontal progress */}
          <ol className="hidden grid-cols-5 gap-2 sm:grid">
            {PROCESSING_STEPS.map((step, index) => {
              const isCompleted =
                index < procConfig.stepIndex ||
                (order.processingStatus === 'completed' && index === procConfig.stepIndex);
              const isCurrent =
                index === procConfig.stepIndex && order.processingStatus !== 'completed';
              const isPartial = isCurrent && Boolean(procConfig.isPartialAtStep);

              return (
                <li key={step.id} className="relative flex flex-col">
                  {index < PROCESSING_STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={`absolute left-8 right-0 top-3.5 h-[2px] rounded-full ${
                        index < procConfig.stepIndex
                          ? 'bg-emerald-500'
                          : isPartial
                            ? 'bg-gradient-to-r from-amber-400 to-slate-200'
                            : 'bg-slate-200'
                      }`}
                    />
                  )}

                  <div className="relative z-10 flex items-center">
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition ${
                        isCompleted
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs shadow-emerald-600/20'
                          : isPartial
                            ? 'border-amber-500 bg-amber-50 text-amber-700 ring-4 ring-amber-500/15'
                            : isCurrent
                              ? 'border-blue-600 bg-blue-600 text-white shadow-xs shadow-blue-600/25 ring-4 ring-blue-600/15'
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
                            ? 'text-amber-900'
                            : isCurrent
                              ? 'text-blue-700'
                              : 'text-slate-400'
                      }`}
                    >
                      {step.title}
                    </p>
                    {isPartial && (
                      <span className="mt-1 inline-block rounded-md bg-amber-100/90 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                        Частично · {order.matchedCount}/{order.totalCount}
                      </span>
                    )}
                    {isCurrent && !isPartial && (
                      <span className="mt-1 inline-block rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                        Текущий этап
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Mobile compact vertical stepper */}
          <ol className="space-y-2.5 sm:hidden">
            {PROCESSING_STEPS.map((step, index) => {
              const isCompleted =
                index < procConfig.stepIndex ||
                (order.processingStatus === 'completed' && index === procConfig.stepIndex);
              const isCurrent =
                index === procConfig.stepIndex && order.processingStatus !== 'completed';
              const isPartial = isCurrent && Boolean(procConfig.isPartialAtStep);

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
                            ? 'font-semibold text-amber-900'
                            : isCurrent
                              ? 'font-semibold text-blue-700'
                              : 'text-slate-400'
                      }`}
                    >
                      {step.title}
                    </span>
                    {isPartial && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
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

        {/* Track 2: Independent Payment Track */}
        <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-slate-100/50 p-4 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <CreditCard className="h-3.5 w-3.5 text-slate-500" />
              Контур оплаты
            </h2>
            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-inset ring-slate-200">
              Независимо от подбора
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2">
            {PAYMENT_STEPS.map((pStep, idx) => {
              const isDone =
                idx < payConfig.stepIndex ||
                (order.paymentStatus === 'paid' && idx === payConfig.stepIndex);
              const isActive = idx === payConfig.stepIndex && order.paymentStatus !== 'paid';

              return (
                <div key={pStep.id} className="flex flex-col gap-1.5">
                  <div
                    className={`h-2 w-full rounded-full ${
                      isDone
                        ? 'bg-emerald-500'
                        : isActive
                          ? payConfig.tone === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                          : 'bg-slate-200/90'
                    }`}
                  />
                  <span
                    className={`text-[11px] leading-tight ${
                      isDone
                        ? 'font-semibold text-emerald-800'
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

      {/* Buyer Guidance Strip */}
      <div
        className={`grid gap-4 px-5 py-4.5 sm:px-6 md:grid-cols-3 ${
          order.guidance.actionRequired
            ? 'bg-gradient-to-r from-amber-50/55 via-white to-blue-50/45'
            : 'bg-slate-50/50'
        }`}
      >
        <div className="flex gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200/80">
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

        <div className="flex gap-3">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${
              order.guidance.actionRequired
                ? 'bg-amber-100/90 text-amber-800 ring-amber-300/60'
                : 'bg-emerald-100/90 text-emerald-800 ring-emerald-300/60'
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
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-emerald-100 text-emerald-900'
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

        <div className="flex gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200/70">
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
