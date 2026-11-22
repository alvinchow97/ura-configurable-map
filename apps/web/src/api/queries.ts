import type { ListScope } from "@configurable-map/config-schema";
import { QueryClient, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "./client.ts";

/**
 * Server state lives in TanStack Query (caching, loading and error states, retries).
 * Local UI state, such as which configuration is active, stays in React state.
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Retry network or server errors briefly. A 4xx won't change on retry.
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.isClientError) && failureCount < 2,
        refetchOnWindowFocus: false,
        // Configurations are immutable, so cached reads stay valid. Lists are
        // invalidated explicitly after create/publish (#13, #15).
        staleTime: 5 * 60_000,
      },
    },
  });

/** Query keys in one place, so invalidation (e.g. after a save) can't miss a variant. */
export const queryKeys = {
  all: ["configurations"] as const,
  default: (datasetId: string) => [...queryKeys.all, "default", datasetId] as const,
  detail: (id: string) => [...queryKeys.all, "detail", id] as const,
  list: (datasetId: string, scope: ListScope, userId: string | null) =>
    [...queryKeys.all, "list", datasetId, scope, userId] as const,
};

export const useDefaultConfiguration = (datasetId: string) =>
  useQuery({
    queryKey: queryKeys.default(datasetId),
    queryFn: ({ signal }) => api.getDefaultConfiguration(datasetId, { signal }),
  });
