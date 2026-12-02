"use client";

import { useCallback, useRef } from "react";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useNotificationStore } from "@/store/notification.store";

interface Options<TVars, TData> {
  mutationFn: (variables: TVars) => Promise<TData>;
  /** Query-key prefixes to refetch afterwards. */
  invalidate?: QueryKey[];
  /** Also refetch after a failure — a `409` usually means our copy is stale. */
  invalidateOnError?: boolean;
  success?: string | ((data: TData, variables: TVars) => string);
  onSuccess?: (data: TData, variables: TVars) => void;
  /** Set for responses carrying a one-time secret or code, so the mutation cache drops them at once. */
  sensitive?: boolean;
}

const fingerprint = (variables: unknown) => JSON.stringify(variables) ?? "";

/**
 * `useMutation` with this module's conventions: invalidate, toast on
 * success; errors are shown inline by the caller.
 *
 * `mutate` ignores a repeat of a call that's still in flight. A button's
 * `isLoading` only applies after a re-render (and form validation is
 * async), so rapid clicks would otherwise send the request again.
 * Different variables — another row — still run in parallel.
 */
export function useMerchantAction<TVars = void, TData = unknown>(options: Options<TVars, TData>) {
  const queryClient = useQueryClient();
  const notify = useNotificationStore((s) => s.showNotification);
  const refresh = () => options.invalidate?.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
  const inFlight = useRef(new Set<string>());

  const mutation = useMutation<TData, unknown, TVars>({
    mutationFn: options.mutationFn,
    ...(options.sensitive ? { gcTime: 0 } : {}),
    onSuccess: (data, variables) => {
      refresh();
      if (options.success) {
        const message = typeof options.success === "function" ? options.success(data, variables) : options.success;
        notify({ type: "success", title: "Done", message });
      }
      options.onSuccess?.(data, variables);
    },
    onError: () => {
      if (options.invalidateOnError) refresh();
    },
    onSettled: (_data, _error, variables) => {
      inFlight.current.delete(fingerprint(variables));
    },
  });

  const { mutate: run } = mutation;
  const mutate = useCallback(
    (variables: TVars) => {
      const key = fingerprint(variables);
      if (inFlight.current.has(key)) return;
      inFlight.current.add(key);
      run(variables);
    },
    [run]
  );

  return { ...mutation, mutate };
}
