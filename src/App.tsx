import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Header } from './components/Header';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { OrderItemsTable } from './components/OrderItemsTable';
import { ScenarioSwitcher } from './components/ScenarioSwitcher';
import { StatusArchitectureModal } from './components/StatusArchitectureModal';
import { StatusOverviewCard } from './components/StatusOverviewCard';
import { SummarySidebar } from './components/SummarySidebar';
import {
  DEFAULT_SCENARIO_ID,
  getOrderForScenario,
  isValidScenarioId,
} from './domain/scenarios';
import type { ScenarioId } from './domain/types';

function readInitialScenario(): ScenarioId {
  if (typeof window === 'undefined') return DEFAULT_SCENARIO_ID;
  const param = new URLSearchParams(window.location.search).get('state');
  return isValidScenarioId(param) ? param : DEFAULT_SCENARIO_ID;
}

export function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>(readInitialScenario);
  const [isInvoicePreviewOpen, setInvoicePreviewOpen] = useState(false);
  const [isStatusGuideOpen, setStatusGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const order = useMemo(() => getOrderForScenario(scenarioId), [scenarioId]);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleSelectScenario = useCallback((nextId: ScenarioId) => {
    setScenarioId(nextId);
    const url = new URL(window.location.href);
    if (nextId === DEFAULT_SCENARIO_ID) {
      url.searchParams.delete('state');
    } else {
      url.searchParams.set('state', nextId);
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7F9] text-slate-900">
      <Header onOpenStatusGuide={() => setStatusGuideOpen(true)} />
      <ScenarioSwitcher activeScenario={scenarioId} onSelect={handleSelectScenario} />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="space-y-6">
          {/* Order Header + Dual-Track Lifecycle + Buyer Guidance */}
          <StatusOverviewCard
            order={order}
            onOpenStatusGuide={() => setStatusGuideOpen(true)}
          />

          {/* Main 12-column asymmetric B2B workspace */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <OrderItemsTable order={order} onNotify={showToast} />
            </div>

            <div className="lg:col-span-4">
              <SummarySidebar
                order={order}
                onOpenInvoicePreview={() => setInvoicePreviewOpen(true)}
                onNotify={showToast}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="mt-10 border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            ПромСнаб · Кабинет покупателя · Прототип для демонстрации сценария обработки заявки{' '}
            <span className="font-mono">№{order.number}</span>
          </p>
          <p className="text-slate-400">
            Все реквизиты и PDF-счёт учебные — документ не предназначен для реальных платежей.
          </p>
        </div>
      </footer>

      {/* Modals */}
      {isInvoicePreviewOpen && order.invoice.isAvailable && (
        <InvoicePreviewModal
          invoice={order.invoice}
          onClose={() => setInvoicePreviewOpen(false)}
          onDownloadNotify={() => showToast(`Загрузка счёта ${order.invoice.filename} начата`)}
        />
      )}

      {isStatusGuideOpen && (
        <StatusArchitectureModal onClose={() => setStatusGuideOpen(false)} />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg ring-1 ring-slate-700"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
export default App;
