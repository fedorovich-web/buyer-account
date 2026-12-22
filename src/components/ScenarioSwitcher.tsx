import { Layers } from 'lucide-react';
import { SCENARIOS } from '../domain/scenarios';
import type { ScenarioId } from '../domain/types';

interface ScenarioSwitcherProps {
  activeScenario: ScenarioId;
  onSelect: (id: ScenarioId) => void;
}

export function ScenarioSwitcher({ activeScenario, onSelect }: ScenarioSwitcherProps) {
  const current = SCENARIOS.find((s) => s.id === activeScenario)!;

  return (
    <section
      aria-label="Демонстрация состояний заявки"
      className="no-print border-b border-slate-200/80 bg-slate-900 text-slate-100"
    >
      <div className="mx-auto max-w-[1320px] px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-500/20 px-2 py-0.5 font-medium text-blue-300 ring-1 ring-inset ring-blue-400/30">
              <Layers className="h-3.5 w-3.5" />
              Демо-переключатель состояний
            </span>
            <span className="hidden text-slate-400 sm:inline">
              — переключите этап, чтобы оценить поведение интерфейса
            </span>
          </div>

          <p className="text-xs text-slate-300 lg:text-right">{current.description}</p>
        </div>

        {/* Horizontally scrollable on mobile, clean grid on desktop */}
        <div
          role="tablist"
          aria-label="Сценарии обработки заявки"
          className="-mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-6 lg:overflow-visible"
        >
          {SCENARIOS.map((scenario) => {
            const isActive = scenario.id === activeScenario;
            return (
              <button
                key={scenario.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onSelect(scenario.id)}
                className={`group flex shrink-0 cursor-pointer flex-col items-start rounded-lg border px-3 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 lg:shrink ${
                  isActive
                    ? 'border-blue-400/70 bg-white text-slate-900 shadow-sm'
                    : 'border-slate-700/80 bg-slate-800/70 text-slate-200 hover:border-slate-600 hover:bg-slate-800'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span
                    className={`text-xs font-semibold ${
                      isActive ? 'text-slate-900' : 'text-slate-100'
                    }`}
                  >
                    {scenario.shortLabel}
                  </span>
                  {scenario.isSourceDataset && (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200'
                          : 'bg-blue-500/20 text-blue-300'
                      }`}
                    >
                      order.json
                    </span>
                  )}
                </div>
                <span
                  className={`mt-0.5 text-[11px] ${
                    isActive ? 'text-slate-600' : 'text-slate-400 group-hover:text-slate-300'
                  }`}
                >
                  {scenario.pillLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
