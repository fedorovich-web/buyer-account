import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { ActivityFeedPanel } from './components/ActivityFeedPanel.js';
import { InvoicePreviewModal } from './components/InvoicePreviewModal.js';
import { LifecyclePanel } from './components/LifecyclePanel.js';
import { OrderItemsSection } from './components/OrderItemsSection.js';
import { SidebarPanel } from './components/SidebarPanel.js';
import { StatusGuideModal } from './components/StatusGuideModal.js';
import { TopMasthead } from './components/TopMasthead.js';
import { useOrderData } from './hooks/useOrderData.js';

export function App() {
  const {
    order,
    scenarioId,
    isInitialLoading,
    isRefreshing,
    error,
    selectScenario,
    refresh,
  } = useOrderData();

  const [isInvoicePreviewOpen, setInvoicePreviewOpen] = useState(false);
  const [isStatusGuideOpen, setStatusGuideOpen] = useState(false);
  const [highlightedItemId, setHighlightedItemId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleJumpToItem = useCallback((itemId: number) => {
    const desktopRow = document.getElementById(`order-item-${itemId}`);
    const mobileCard = document.getElementById(`order-item-mobile-${itemId}`);
    const target =
      desktopRow && desktopRow.offsetParent !== null ? desktopRow : mobileCard ?? desktopRow;

    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedItemId(itemId);
    window.setTimeout(() => {
      setHighlightedItemId((prev) => (prev === itemId ? null : prev));
    }, 2400);
  }, []);

  const handleInvoiceDownloaded = useCallback(() => {
    showToast('Счёт invoice-demo.pdf загружается · событие записано в SQLite');
    window.setTimeout(() => refresh(), 600);
  }, [refresh, showToast]);

  if (isInitialLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-[#EFF2F7]">
        <div className="masthead-surface h-64 w-full animate-pulse" />
        <div className="mx-auto -mt-12 w-full max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EFF2F7] p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="mt-3 text-base font-semibold text-slate-900">
            Не удалось загрузить заявку
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{error}</p>
          <button
            type="button"
            onClick={refresh}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Повторить запрос
          </button>
        </div>
      </div>
    );
  }

  if (!order) return null;

  return (
    <div className="flex min-h-screen flex-col bg-[#EFF2F7] text-slate-900">
      <TopMasthead
        order={order}
        activeScenario={scenarioId}
        isRefreshing={isRefreshing}
        onSelectScenario={selectScenario}
        onOpenStatusGuide={() => setStatusGuideOpen(true)}
        onDownloadInvoice={handleInvoiceDownloaded}
      />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <LifecyclePanel
            order={order}
            onOpenStatusGuide={() => setStatusGuideOpen(true)}
          />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <OrderItemsSection
                order={order}
                highlightedItemId={highlightedItemId}
                onNotify={showToast}
              />
              <ActivityFeedPanel
                order={order}
                onCommentCreated={refresh}
                onNotify={showToast}
              />
            </div>
            <div className="lg:col-span-4">
              <SidebarPanel
                order={order}
                onOpenInvoicePreview={() => setInvoicePreviewOpen(true)}
                onDownloadInvoice={handleInvoiceDownloaded}
                onJumpToItem={handleJumpToItem}
              />
            </div>
          </div>
        </div>
      </main>

      <footer className="mt-12 border-t border-slate-200/90 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            ПромСнаб · Кабинет покупателя · Заявка{' '}
            <span className="font-mono font-medium text-slate-700">№{order.number}</span> ·
            Fastify + SQLite
          </p>
          <p className="text-slate-400">
            Все реквизиты и PDF-счёт учебные — документ не предназначен для реальных платежей.
          </p>
        </div>
      </footer>

      {isInvoicePreviewOpen && order.invoice.isAvailable && (
        <InvoicePreviewModal
          invoice={order.invoice}
          onClose={() => setInvoicePreviewOpen(false)}
          onDownloadInvoice={handleInvoiceDownloaded}
        />
      )}

      {isStatusGuideOpen && <StatusGuideModal onClose={() => setStatusGuideOpen(false)} />}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-medium text-white shadow-xl ring-1 ring-white/15"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
