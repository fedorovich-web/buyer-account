import { GitBranch, Info, Printer } from 'lucide-react';

interface HeaderProps {
  onOpenStatusGuide: () => void;
}

export function Header({ onOpenStatusGuide }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M5 6.5C5 5.67157 5.67157 5 6.5 5H13.5C16.2614 5 18.5 7.23858 18.5 10C18.5 12.7614 16.2614 15 13.5 15H9V18.5C9 18.7761 8.77614 19 8.5 19H6.5C5.67157 19 5 18.3284 5 17.5V6.5ZM9 8.5V11.5H13.25C14.0784 11.5 14.75 10.8284 14.75 10C14.75 9.17157 14.0784 8.5 13.25 8.5H9Z"
                fill="currentColor"
              />
              <circle cx="18" cy="18" r="2.75" fill="#3B82F6" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-slate-900">
                ПромСнаб
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden truncate text-sm font-medium text-slate-600 sm:inline">
                Кабинет покупателя
              </span>
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">
              <span className="sm:hidden">Кабинет покупателя</span>
              <span className="hidden sm:inline">Портал отслеживания коммерческих заявок и счетов</span>
            </p>
          </div>
        </div>

        {/* Utility Actions */}
        <div className="no-print flex shrink-0 items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 md:inline-flex">
            <Info className="h-3.5 w-3.5 text-slate-400" />
            Учебные данные · не для оплаты
          </span>

          <button
            type="button"
            onClick={onOpenStatusGuide}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 sm:px-3 sm:text-[13px]"
          >
            <GitBranch className="h-3.5 w-3.5 shrink-0 text-blue-600" />
            <span>Модель статусов</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Распечатать страницу заявки"
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-600 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 sm:inline-flex"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Печать</span>
          </button>
        </div>
      </div>
    </header>
  );
}
