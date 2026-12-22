import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SCENARIO_ID, isValidScenarioId } from '../../shared/statuses.js';
import type { OrderViewModel, ScenarioId } from '../../shared/types.js';
import { fetchOrder } from '../api/ordersClient.js';

const DEFAULT_ORDER_NUMBER = '853933';

function readScenarioFromUrl(): ScenarioId {
  if (typeof window === 'undefined') return DEFAULT_SCENARIO_ID;
  const value = new URLSearchParams(window.location.search).get('state');
  return isValidScenarioId(value) ? value : DEFAULT_SCENARIO_ID;
}

export interface UseOrderDataResult {
  order: OrderViewModel | null;
  scenarioId: ScenarioId;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  selectScenario: (next: ScenarioId) => void;
  refresh: () => void;
}

export function useOrderData(): UseOrderDataResult {
  const [scenarioId, setScenarioId] = useState<ScenarioId>(readScenarioFromUrl);
  const [order, setOrder] = useState<OrderViewModel | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const onPopState = () => {
      setScenarioId(readScenarioFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsRefreshing(true);
    setError(null);

    fetchOrder(DEFAULT_ORDER_NUMBER, scenarioId, controller.signal)
      .then((data) => {
        setOrder(data);
        setIsRefreshing(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error ? err.message : 'Не удалось загрузить данные заявки с сервера',
        );
        setIsRefreshing(false);
      });

    return () => controller.abort();
  }, [scenarioId, reloadNonce]);

  const selectScenario = useCallback((next: ScenarioId) => {
    setScenarioId((prev) => {
      if (prev === next) return prev;
      const url = new URL(window.location.href);
      if (next === DEFAULT_SCENARIO_ID) {
        url.searchParams.delete('state');
      } else {
        url.searchParams.set('state', next);
      }
      window.history.pushState({}, '', url.toString());
      return next;
    });
  }, []);

  const refresh = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  return {
    order,
    scenarioId,
    isInitialLoading: order === null && isRefreshing,
    isRefreshing,
    error,
    selectScenario,
    refresh,
  };
}
