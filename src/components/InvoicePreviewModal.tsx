import { useRef } from 'react';
import { Download, ExternalLink, FileText, ShieldCheck, X } from 'lucide-react';
import { formatFileSize } from '../../shared/money.js';
import type { InvoiceInfo } from '../../shared/types.js';
import { useDialogFocus } from '../hooks/useDialogFocus.js';

interface InvoicePreviewModalProps {
  invoice: InvoiceInfo;
  payerName: string;
  onClose: () => void;
  onDownloadInvoice: () => void;
}

export function InvoicePreviewModal({
  invoice,
  payerName,
  onClose,
  onDownloadInvoice,
}: InvoicePreviewModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5 sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 id="invoice-modal-title" className="text-sm font-semibold text-slate-900">
                Счёт <span className="font-mono">{invoice.number}</span>
              </h2>
              <p className="text-xs leading-snug text-slate-500">
                {invoice.filename} · {formatFileSize(invoice.fileSizeBytes)} · {invoice.note}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href={invoice.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>В новой вкладке</span>
            </a>
            <a
              href={invoice.downloadUrl}
              download={invoice.filename}
              onClick={onDownloadInvoice}
              className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              Скачать PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть предпросмотр"
              className="ml-1 cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile Touch-Friendly PDF Card (avoids broken mobile browser iframe PDF rendering) */}
        <div className="space-y-4 p-5 sm:hidden">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-900">
              Документ готов к просмотру и скачиванию
            </p>
            <dl className="mt-2.5 space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Номер счёта:</dt>
                <dd className="font-mono font-semibold text-slate-900">{invoice.number}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Плательщик:</dt>
                <dd className="font-medium text-slate-900">{payerName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Размер файла:</dt>
                <dd className="font-mono text-slate-700">{formatFileSize(invoice.fileSizeBytes)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{invoice.scopeNote}</p>
          </div>

          <div className="flex flex-col gap-2.5">
            <a
              href={invoice.downloadUrl}
              download={invoice.filename}
              onClick={onDownloadInvoice}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Download className="h-4 w-4" />
              Скачать счёт PDF
            </a>
            <a
              href={invoice.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Открыть PDF на весь экран
            </a>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{invoice.note}</span>
          </p>
        </div>

        {/* Desktop Embedded PDF Viewer */}
        <div className="hidden flex-1 bg-slate-100 sm:block">
          <iframe
            src={`${invoice.previewUrl}#view=FitH`}
            title={`Предпросмотр счёта ${invoice.number}`}
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
