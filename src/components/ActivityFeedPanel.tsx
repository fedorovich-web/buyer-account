import { useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Database, History, MessageSquarePlus, Send } from 'lucide-react';
import type { OrderActivityEvent, OrderViewModel } from '../../shared/types.js';
import { postOrderComment } from '../api/ordersClient.js';

interface ActivityFeedPanelProps {
  order: OrderViewModel;
  onCommentCreated: () => void;
  onNotify: (message: string) => void;
}

const QUICK_PROMPTS = [
  'Подскажите ориентировочный срок подбора по позиции №10 (Тройник DN160/110 45°)?',
  'Готовы оплатить предварительный счёт на 9 позиций сейчас, чтобы ускорить отгрузку.',
] as const;

function formatEventDisplayTime(event: OrderActivityEvent): string {
  if ((event.kind === 'buyer_message' || event.kind === 'audit') && event.occurredAtIso) {
    const parsed = new Date(event.occurredAtIso);
    if (!Number.isNaN(parsed.getTime())) {
      const timeStr = parsed.toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `Сегодня, ${timeStr}`;
    }
  }
  return event.timestamp;
}

export function ActivityFeedPanel({
  order,
  onCommentCreated,
  onNotify,
}: ActivityFeedPanelProps) {
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submitMessage = async () => {
    const trimmed = message.trim();
    if (trimmed.length < 2) {
      setFormError('Введите сообщение длиной не менее 2 символов');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await postOrderComment(order.number, { message: trimmed });
      setMessage('');
      onCommentCreated();
      onNotify('Сообщение менеджеру сохранено в SQLite');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Не удалось отправить сообщение');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitMessage();
  };

  const handleTextareaKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isSubmitting && message.trim().length >= 2) {
        void submitMessage();
      }
    }
  };

  return (
    <section
      aria-label="История обработки и связь с менеджером"
      className="card-elevated overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-b from-slate-50/70 to-white px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">
            История событий и сообщения менеджеру
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-800 ring-1 ring-inset ring-emerald-600/20">
          <Database className="h-3 w-3" />
          Хранится в SQLite
        </span>
      </div>

      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-12">
        {/* Timeline column (7 cols) */}
        <div className="lg:col-span-7">
          <ol className="space-y-4">
            {order.timeline.map((event, idx) => {
              const isBuyerMessage = event.kind === 'buyer_message';
              const isAudit = event.kind === 'audit';
              return (
                <li key={event.id} className="relative flex gap-3">
                  {idx < order.timeline.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-[-16px] left-[5px] top-3.5 w-px bg-slate-200"
                    />
                  )}
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white ${
                      isBuyerMessage
                        ? 'bg-blue-600'
                        : isAudit
                          ? 'bg-slate-400'
                          : event.tone === 'success'
                            ? 'bg-emerald-500'
                            : event.tone === 'warning'
                              ? 'bg-amber-500'
                              : event.tone === 'info'
                                ? 'bg-blue-500'
                                : 'bg-slate-400'
                    }`}
                  />
                  <div
                    className={`min-w-0 flex-1 ${
                      isBuyerMessage
                        ? 'rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className="text-xs font-semibold text-slate-900">{event.title}</p>
                      <time
                        dateTime={event.occurredAtIso ?? undefined}
                        className="text-[11px] text-slate-400"
                      >
                        {formatEventDisplayTime(event)}
                      </time>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">{event.actor}</p>
                    {event.detail && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">{event.detail}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Interactive Buyer-to-Manager Comment Box (5 cols) */}
        <div className="no-print flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/75 p-4 lg:col-span-5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <MessageSquarePlus className="h-4 w-4 text-blue-600" />
              <span>Написать менеджеру по заявке</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Вопрос по аналогам, срокам отгрузки или счёту сохранится в журнале заявки (SQLite).
            </p>

            {/* Quick-fill B2B prompts */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => {
                    setMessage(prompt);
                    setFormError(null);
                  }}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left text-[11px] leading-snug text-slate-600 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-slate-900"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
            <textarea
              rows={3}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (formError) setFormError(null);
              }}
              onKeyDown={handleTextareaKeyDown}
              maxLength={500}
              placeholder="Например: можно ли подобрать аналог Sinikon для позиции №10? (Ctrl+Enter)"
              aria-label="Сообщение менеджеру по заявке"
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            {formError && <p className="text-[11px] font-medium text-red-600">{formError}</p>}
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-slate-400">{message.length}/500</span>
              <button
                type="submit"
                disabled={isSubmitting || message.trim().length < 2}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Send className="h-3.5 w-3.5" />
                {isSubmitting ? 'Сохранение...' : 'Отправить'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
