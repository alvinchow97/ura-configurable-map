import type { ListScope } from "@configurable-map/config-schema";
import { keepPreviousData, QueryClient, useQuery } from "@tanstack/react-query";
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
  // Includes the user: visibility depends on who asks (a private config 404s for others).
  detail: (id: string, userId: string | null) => [...queryKeys.all, "detail", id, userId] as const,
  list: (datasetId: string, scope: ListScope, userId: string | null) =>
    [...queryKeys.all, "list", datasetId, scope, userId] as const,
};

export const useDefaultConfiguration = (datasetId: string) =>
  useQuery({
    queryKey: queryKeys.default(datasetId),
    queryFn: ({ signal }) => api.getDefaultConfiguration(datasetId, { signal }),
  });

/** Everything the caller can see (system + published + own), for the picker. */
export const useConfigurationList = (datasetId: string, userId: string | null) =>
  useQuery({
    queryKey: queryKeys.list(datasetId, "all", userId),
    queryFn: ({ signal }) => api.listConfigurations(datasetId, "all", { userId, signal }),
  });

/**
 * One configuration, with its body. Disabled while `id` is null. While switching from one
 * id to another, it keeps the previous data, so the map doesn't flash back to unstyled.
 */
export const useConfiguration = (id: string | null, userId: string | null) =>
  useQuery({
    queryKey: queryKeys.detail(id ?? "none", userId),
    queryFn: ({ signal }) => api.getConfiguration(id!, { userId, signal }),
    enabled: id !== null,
    placeholderData: keepPreviousData,
  });
