import { useEffect } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import type { InvoiceInfo } from '../domain/types';

interface InvoicePreviewModalProps {
  invoice: InvoiceInfo;
  onClose: () => void;
  onDownloadNotify: () => void;
}

export function InvoicePreviewModal({
  invoice,
  onClose,
  onDownloadNotify,
}: InvoicePreviewModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2 id="invoice-modal-title" className="text-sm font-semibold text-slate-900">
                Счёт <span className="font-mono">{invoice.number}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {invoice.filename} · {invoice.note}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={invoice.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">В новой вкладке</span>
            </a>
            <a
              href={invoice.url}
              download={invoice.filename}
              onClick={onDownloadNotify}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              Скачать PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно"
              className="ml-1 cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Embedded PDF Viewer */}
        <div className="flex-1 bg-slate-100">
          <iframe
            src={`${invoice.url}#view=FitH`}
            title={`Предпросмотр счёта ${invoice.number}`}
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
