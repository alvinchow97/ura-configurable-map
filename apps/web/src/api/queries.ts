import type { CreateConfigurationRequest, ListScope } from "@configurable-map/config-schema";
import {
  keepPreviousData,
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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
  users: ["users"] as const,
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

/**
 * Saves a new configuration (#13). On success, it seeds the detail cache, so selecting the
 * new config needs no extra request, and invalidates every list, so pickers show it.
 */
export const useCreateConfiguration = (datasetId: string, userId: string | null) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateConfigurationRequest) =>
      api.createConfiguration(datasetId, input, { userId }),
    onSuccess: async (created) => {
      queryClient.setQueryData(queryKeys.detail(created.id, userId), created);
      await queryClient.invalidateQueries({ queryKey: [...queryKeys.all, "list"] });
    },
  });
};

/** The demo users (stub identity). They never change at runtime, so they're cached for good. */
export const useUsers = () =>
  useQuery({
    queryKey: queryKeys.users,
    queryFn: ({ signal }) => api.listUsers({ signal }),
    staleTime: Infinity,
  });

/**
 * Publishes a configuration (#15). On success, it updates the cached detail in place (the
 * map keeps it, now badged "published") and invalidates every list, so it moves to
 * "Shared" for others and shows "(published)" for its owner.
 */
export const usePublishConfiguration = (userId: string | null) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.publishConfiguration(id, { userId }),
    onSuccess: async (published) => {
      queryClient.setQueryData(queryKeys.detail(published.id, userId), published);
      await queryClient.invalidateQueries({ queryKey: [...queryKeys.all, "list"] });
    },
  });
};
