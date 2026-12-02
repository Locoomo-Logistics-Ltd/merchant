"use client";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { isApiError } from "@/core/api/errors";
import type { CursorPage } from "@/core/types";

/** A cursor-paginated list with "Load more" (guide §3.5). */
export function useCursorList<T>(
  queryKey: readonly unknown[],
  fetchPage: (cursor: string | undefined) => Promise<CursorPage<T>>,
  options: { enabled?: boolean; refetchInterval?: number | false; gcTime?: number } = {}
) {
  const queryClient = useQueryClient();
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore && last.nextCursor ? last.nextCursor : undefined),
    enabled: options.enabled,
    refetchInterval: options.refetchInterval,
    ...(options.gcTime !== undefined ? { gcTime: options.gcTime } : {}),
    retry: false,
  });

  const cursorBroken = isApiError(query.error) && query.error.code === "INVALID_CURSOR";

  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    isLoading: query.isLoading,
    error: query.error,
    hasMore: !!query.hasNextPage,
    loadMore: () => query.fetchNextPage(),
    isLoadingMore: query.isFetchingNextPage,
    // An altered cursor can only be recovered from the top.
    retry: () => (cursorBroken ? queryClient.resetQueries({ queryKey }) : query.refetch()),
  };
}
