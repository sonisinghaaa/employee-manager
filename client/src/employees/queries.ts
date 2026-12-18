// ════════════════════════════════════════════════════════════════════
//  TanStack Query hooks: server data with loading/error states and a cache.
//  Pages call these hooks; they never call the API functions directly.
// ════════════════════════════════════════════════════════════════════

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createEmployee,
  deleteEmployee,
  fetchEmployee,
  fetchEmployees,
  updateEmployee,
  type EmployeeInput,
  type EmployeePage,
  type ListParams,
} from '../api/employees'

// QUERY KEYS: the "address" of each piece of data in the cache.
// ['employees', 'list', {page: 2, ...}] and ['employees', 'detail', '7'] both start
// with 'employees', so invalidating ['employees'] refreshes ALL of them at once.
export const employeeKeys = {
  all: ['employees'] as const,
  lists: () => [...employeeKeys.all, 'list'] as const,
  list: (params: ListParams) => [...employeeKeys.lists(), params] as const,
  detail: (id: string) => [...employeeKeys.all, 'detail', id] as const,
}

// ─── Reading ────────────────────────────────────────────────────────

export function useEmployees(params: ListParams) {
  return useQuery({
    queryKey: employeeKeys.list(params), // new params → new key → new fetch
    queryFn: () => fetchEmployees(params),
    // While page 2 loads, keep showing page 1 instead of a blank "Loading…".
    placeholderData: keepPreviousData,
  })
}

export function useEmployee(id: string) {
  return useQuery({
    queryKey: employeeKeys.detail(id),
    queryFn: () => fetchEmployee(id),
  })
}

// ─── Writing (mutations) ────────────────────────────────────────────
// After a change, "invalidate" = mark cached lists as stale → they refetch.

export function useCreateEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: EmployeeInput) => createEmployee(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
  })
}

export function useUpdateEmployee(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: EmployeeInput) => updateEmployee(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
  })
}

// ⭐ OPTIMISTIC DELETE WITH ROLLBACK
// 1. onMutate:  remove the row from the screen IMMEDIATELY (don't wait for the server)
// 2. onError:   the server said no → put the saved copy back (rollback)
// 3. onSettled: either way, refetch so the screen matches the server exactly
export function useDeleteEmployee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteEmployee(id),

    onMutate: async (id: string) => {
      // Stop any list fetch that's in flight, so it can't overwrite our change.
      await queryClient.cancelQueries({ queryKey: employeeKeys.lists() })

      // Take a SNAPSHOT of every cached list page (to restore on error).
      const snapshot = queryClient.getQueriesData<EmployeePage>({ queryKey: employeeKeys.lists() })

      // Remove the employee from every cached list page.
      queryClient.setQueriesData<EmployeePage>({ queryKey: employeeKeys.lists() }, (page) =>
        page && page.data.some((e) => e.id === id)
          ? { ...page, data: page.data.filter((e) => e.id !== id), total: page.total - 1 }
          : page,
      )

      return { snapshot } // handed to onError as `context`
    },

    onError: (_error, _id, context) => {
      // ROLLBACK: put every list page back exactly as it was.
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },

    onSettled: () => queryClient.invalidateQueries({ queryKey: employeeKeys.lists() }),
  })
}
