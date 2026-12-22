import type { OrderViewModel, ScenarioId } from '../../shared/types.js';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function fetchOrder(
  orderNumber: string,
  scenarioId: ScenarioId,
  signal?: AbortSignal,
): Promise<OrderViewModel> {
  const params = new URLSearchParams({ state: scenarioId });
  const response = await fetch(
    `/api/v1/orders/${encodeURIComponent(orderNumber)}?${params.toString()}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    },
  );

  if (!response.ok) {
    let message = `Ошибка сервера (${response.status})`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload.message) message = payload.message;
    } catch {
      // Ignore JSON parse errors on non-JSON error payloads
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as OrderViewModel;
}
