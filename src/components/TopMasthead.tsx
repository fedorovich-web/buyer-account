import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  CalendarClock,
  Check,
  Clock3,
  Copy,
  Database,
  Download,
  FileText,
  GitBranch,
  Layers,
  Lock,
  Printer,
  Truck,
} from 'lucide-react';
import { formatFileSize, formatRub, pluralizeRu } from '../../shared/money.js';
import {
  PAYMENT_STATUS_CONFIG,
  PROCESSING_STATUS_CONFIG,
  SCENARIOS,
} from '../../shared/statuses.js';
import type { OrderViewModel, ScenarioId, StatusTone } from '../../shared/types.js';

interface TopMastheadProps {
  order: OrderViewModel;
  activeScenario: ScenarioId;
  isRefreshing: boolean;
  onSelectScenario: (id: ScenarioId) => void;
  onOpenStatusGuide: () => void;
  onDownloadInvoice: () => void;
}

function darkPillStyle(tone: StatusTone): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35';
    case 'warning':
      return 'bg-amber-500/15 text-amber-200 ring-amber-400/40';
    case 'info':
      return 'bg-blue-500/20 text-blue-200 ring-blue-400/40';
    case 'neutral':
      return 'bg-white/10 text-slate-200 ring-white/20';
  }
}

function darkDotStyle(tone: StatusTone): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-400';
    case 'warning':
      return 'bg-amber-400';
    case 'info':
      return 'bg-blue-400';
    case 'neutral':
      return 'bg-slate-400';
  }
}

export function TopMasthead({
  order,
  activeScenario,
  isRefreshing,
  onSelectScenario,
  onOpenStatusGuide,
  onDownloadInvoice,
}: TopMastheadProps) {
  const [copiedOrderNum, setCopiedOrderNum] = useState(false);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Map<ScenarioId, HTMLButtonElement>>(new Map());

  useEffect(() => {
    const centerActiveTab = () => {
      const container = tabListRef.current;
      const tab = tabRefs.current.get(activeScenario);
      if (!container || !tab || container.scrollWidth <= container.clientWidth) return;
      const targetLeft = tab.offsetLeft - (container.clientWidth - tab.clientWidth) / 2;
      container.scrollLeft = Math.max(0, targetLeft);
    };

    centerActiveTab();
    window.addEventListener('resize', centerActiveTab);
    return () => window.removeEventListener('resize', centerActiveTab);
  }, [activeScenario]);

  const procConfig = PROCESSING_STATUS_CONFIG[order.processingStatus];
  const payConfig = PAYMENT_STATUS_CONFIG[order.paymentStatus];
  const progressPct = Math.round((order.matchedCount / order.totalCount) * 100);
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const matchedArc = ringCircumference * (progressPct / 100);
  const pendingArc = ringCircumference - matchedArc;
  const firstWave = order.shippingGroups[0];

  const handleCopyOrderNumber = () => {
    navigator.clipboard?.writeText(order.number).catch(() => {});
    setCopiedOrderNum(true);
    window.setTimeout(() => setCopiedOrderNum(false), 1800);
  };

  const handleTabKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % SCENARIOS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + SCENARIOS.length) % SCENARIOS.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = SCENARIOS.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const targetScenario = SCENARIOS[nextIndex];
      if (targetScenario) {
        onSelectScenario(targetScenario.id);
        tabRefs.current.get(targetScenario.id)?.focus();
      }
    }
  };

  return (
    <div className="relative">
      {isRefreshing && (
        <div
          aria-hidden="true"
          className="no-print fixed inset-x-0 top-0 z-50 h-0.5 animate-pulse bg-gradient-to-r from-blue-500 via-cyan-300 to-blue-500"
        />
      )}

      <header className="masthead-surface pb-20 text-white">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-600/25 ring-1 ring-white/20">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                  <path
                    d="M5 6.5C5 5.67157 5.67157 5 6.5 5H13.5C16.2614 5 18.5 7.23858 18.5 10C18.5 12.7614 16.2614 15 13.5 15H9V18.5C9 18.7761 8.77614 19 8.5 19H6.5C5.67157 19 5 18.3284 5 17.5V6.5ZM9 8.5V11.5H13.25C14.0784 11.5 14.75 10.8284 14.75 10C14.75 9.17157 14.0784 8.5 13.25 8.5H9Z"
                    fill="currentColor"
                  />
                  <circle cx="18" cy="18" r="2.75" fill="#93C5FD" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-white">
                    ПромСнаб
                  </span>
                  <span className="hidden text-white/25 sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="hidden truncate text-sm font-medium text-slate-300 sm:inline">
                    Кабинет покупателя
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 sm:hidden">Кабинет покупателя</p>
              </div>
            </div>

            <div className="no-print flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onOpenStatusGuide}
                title="Данные загружаются из SQLite через Fastify REST API"
                className="hidden cursor-pointer items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-inset ring-emerald-400/25 transition hover:bg-emerald-500/20 md:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <Database className="h-3 w-3" />
                SQLite API
              </button>

              <button
                type="button"
                onClick={onOpenStatusGuide}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/[0.14] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <GitBranch className="h-3.5 w-3.5 text-blue-300" />
                <span>Модель статусов</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                title="Печать страницы заявки"
                className="hidden cursor-pointer items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.12] hover:text-white sm:inline-flex"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Печать</span>
              </button>
            </div>
          </div>

          {/* Order Title & Two Separated Status Badges */}
          <div className="flex flex-col gap-5 pt-7 pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-md bg-blue-500/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-blue-200 ring-1 ring-inset ring-blue-400/30">
                  Входящая заявка
                </span>
                <span className="text-xs text-slate-400">Учебные данные · не для оплаты</span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Заявка <span className="font-mono text-blue-100">№{order.number}</span>
                </h1>
                <button
                  type="button"
                  onClick={handleCopyOrderNumber}
                  className="no-print inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/[0.08] px-2.5 py-1 text-xs font-medium text-slate-200 ring-1 ring-inset ring-white/15 transition hover:bg-white/[0.15] hover:text-white"
                >
                  {copiedOrderNum ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Скопировано</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Копировать</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 sm:text-[13px]">
                <span className="font-medium text-white">{order.payer.name}</span>
                <span className="font-mono text-slate-400">ИНН {order.payer.inn}</span>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                  Обновлено: {order.updatedAtLabel}
                </span>
              </div>
            </div>

            {/* Dual Orthogonal Status Pills */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-3.5 py-2.5 ring-1 ring-inset ring-white/12 backdrop-blur-xs">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Обработка
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${darkPillStyle(
                    procConfig.tone,
                  )}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${darkDotStyle(procConfig.tone)} ${
                      order.processingStatus === 'partially_quoted' ||
                      order.processingStatus === 'sourcing'
                        ? 'animate-pulse'
                        : ''
                    }`}
                  />
                  {procConfig.label}
                  {order.processingStatus === 'partially_quoted' && (
                    <span className="font-mono text-[11px] opacity-85">
                      ({order.matchedCount}/{order.totalCount})
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-3.5 py-2.5 ring-1 ring-inset ring-white/12 backdrop-blur-xs">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Оплата
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${darkPillStyle(
                    payConfig.tone,
                  )}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${darkDotStyle(payConfig.tone)}`} />
                  {payConfig.label}
                </span>
              </div>
            </div>
          </div>

          {/* Integrated Glass Demo Scenario Dock */}
          <div className="no-print rounded-2xl bg-white/[0.045] p-3 ring-1 ring-inset ring-white/10 backdrop-blur-xs">
            <div className="mb-2.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-blue-200">
                  <Layers className="h-3.5 w-3.5 text-blue-400" />
                  Демо-состояния заявки
                </span>
              </div>
              <p className="text-xs text-slate-300/90">{order.scenario.description}</p>
            </div>

            <div
              ref={tabListRef}
              role="tablist"
              aria-label="Переключатель состояний заявки"
              className="relative -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 lg:grid lg:grid-cols-6 lg:overflow-visible"
            >
              {SCENARIOS.map((scenario, index) => {
                const isActive = scenario.id === activeScenario;
                return (
                  <button
                    key={scenario.id}
                    ref={(el) => {
                      if (el) {
                        tabRefs.current.set(scenario.id, el);
                      } else {
                        tabRefs.current.delete(scenario.id);
                      }
                    }}
                    role="tab"
                    type="button"
                    tabIndex={isActive ? 0 : -1}
                    aria-selected={isActive}
                    onClick={() => onSelectScenario(scenario.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`flex shrink-0 cursor-pointer flex-col items-start rounded-xl px-3 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 lg:shrink ${
                      isActive
                        ? 'bg-white text-slate-950 shadow-lg shadow-black/25'
                        : 'bg-slate-800/70 text-slate-100 ring-1 ring-inset ring-white/10 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <span
                        className={`text-xs font-semibold ${
                          isActive ? 'text-slate-950' : 'text-slate-100'
                        }`}
                      >
                        {scenario.shortLabel}
                      </span>
                      {scenario.isSourceDataset && (
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            isActive
                              ? 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200'
                              : 'bg-blue-500/20 text-blue-200'
                          }`}
                        >
                          order.json
                        </span>
                      )}
                    </div>
                    <span
                      className={`mt-0.5 text-[11px] ${
                        isActive ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {scenario.pillLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Overlapping 4-Card Executive KPI Bento Strip */}
      <div className="mx-auto -mt-12 max-w-[1320px] px-4 sm:px-6 lg:px-8 print:mt-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: Matching Progress Ring */}
          <div className="kpi-elevated flex items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Подбор позиций
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {order.matchedCount}{' '}
                <span className="text-base font-medium text-slate-400">/ {order.totalCount}</span>
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {order.pendingCount > 0 ? (
                  <span className="font-medium text-amber-700">
                    {order.pendingCount}{' '}
                    {pluralizeRu(
                      order.pendingCount,
                      'позиция в работе',
                      'позиции в работе',
                      'позиций в работе',
                    )}
                  </span>
                ) : (
                  <span className="font-medium text-emerald-700">Все позиции подобраны</span>
                )}
              </p>
            </div>

            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="4.5"
                />
                {order.pendingCount > 0 && order.matchedCount > 0 && (
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke="#F59E0B"
                    strokeOpacity="0.45"
                    strokeWidth="4.5"
                    strokeDasharray={`${pendingArc} ${ringCircumference}`}
                    strokeDashoffset={-matchedArc}
                    className="transition-all duration-300"
                  />
                )}
                {progressPct > 0 && (
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke={order.pendingCount > 0 ? '#10B981' : '#059669'}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={`${matchedArc} ${ringCircumference}`}
                    className="transition-all duration-300"
                  />
                )}
              </svg>
              <span className="absolute font-mono text-[11px] font-bold tabular-nums text-slate-700">
                {progressPct}%
              </span>
            </div>
          </div>

          {/* KPI 2: Financial Total */}
          <div className="kpi-elevated flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {order.matchedCount === 0
                  ? 'Оценка суммы'
                  : order.isTotalPreliminary
                    ? 'Предварительный итог'
                    : 'Итого по заявке'}
              </p>
              {order.isTotalPreliminary && order.matchedCount > 0 && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                  Изменится
                </span>
              )}
            </div>
            <div className="mt-1">
              {order.matchedCount === 0 ? (
                <p className="text-xl font-bold text-slate-400">Ожидает расчёта</p>
              ) : (
                <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-slate-900">
                  {formatRub(order.matchedTotalKopecks)}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500">
                {order.matchedCount === 0
                  ? 'Цены появятся после подбора'
                  : `По ${order.matchedCount} из ${order.totalCount} поз. · без НДС`}
              </p>
            </div>
          </div>

          {/* KPI 3: Shipping Windows */}
          <div className="kpi-elevated flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Сроки отгрузки
              </p>
              <Truck className="h-4 w-4 text-slate-400" />
            </div>
            {order.shippingGroups.length === 0 ? (
              <div className="mt-1">
                <p className="text-lg font-bold text-slate-400">Уточняются</p>
                <p className="mt-1 text-xs text-slate-500">Зависят от наличия у поставщиков</p>
              </div>
            ) : order.shippingGroups.length === 1 && firstWave ? (
              <div className="mt-1">
                <p className="text-lg font-bold text-slate-900">{firstWave.eta}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Единая отгрузка по всем {firstWave.itemCount} позициям
                </p>
              </div>
            ) : (
              <div className="mt-1">
                <p className="text-lg font-bold text-slate-900">
                  2 волны{' '}
                  <span className="text-sm font-medium text-slate-500">(2–3 и 5–7 дн.)</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {order.shippingGroups.map((g) => `${g.itemCount} поз.`).join(' + ')} после оплаты
                </p>
              </div>
            )}
          </div>

          {/* KPI 4: Quick Invoice CTA */}
          <div className="kpi-elevated flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Счёт <span className="font-mono">{order.invoice.number}</span>
              </p>
              {order.invoice.isAvailable ? (
                <span className="font-mono text-[11px] text-slate-400">
                  PDF · {formatFileSize(order.invoice.fileSizeBytes)}
                </span>
              ) : (
                <Lock className="h-3.5 w-3.5 text-slate-400" />
              )}
            </div>

            {order.invoice.isAvailable ? (
              <div className="no-print mt-2 flex items-center gap-2">
                <a
                  href={order.invoice.downloadUrl}
                  download={order.invoice.filename}
                  onClick={onDownloadInvoice}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 active:bg-blue-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Скачать PDF
                </a>
                <div
                  title={`Файл ${order.invoice.filename}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 ring-1 ring-inset ring-red-200/70"
                >
                  <FileText className="h-4 w-4" />
                </div>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-500">
                <Clock3 className="h-3.5 w-3.5 shrink-0" />
                <span>Будет готов после подбора</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
