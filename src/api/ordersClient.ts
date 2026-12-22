import type {
  CreateCommentRequest,
  CreateCommentResponse,
  OrderViewModel,
  ScenarioId,
} from '../../shared/types.js';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: string };
    if (payload.message) return payload.message;
  } catch {
    // Fallback to HTTP status message
  }
  return `Ошибка сервера (${response.status})`;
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
    throw new ApiError(await extractErrorMessage(response), response.status);
  }

  return (await response.json()) as OrderViewModel;
}

export async function postOrderComment(
  orderNumber: string,
  payload: CreateCommentRequest,
): Promise<CreateCommentResponse> {
  const response = await fetch(
    `/api/v1/orders/${encodeURIComponent(orderNumber)}/comments`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }

  return (await response.json()) as CreateCommentResponse;
}
