import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/errors'
import { SORT_FIELDS, type ListParams, type SortField } from '../api/employees'
import Can from '../auth/Can'
import EmployeeTable from '../components/EmployeeTable'
import Pagination from '../components/Pagination'
import { useDeleteEmployee, useEmployees } from '../employees/queries'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import type { Employee } from '../types'

const PAGE_SIZE = 10

export default function EmployeesPage() {
  // ─── 1. Read page / search / sort FROM THE URL ───────────────────
  // e.g. /employees?page=2&search=sharma&sortBy=salary&order=desc
  // Keeping them in the URL means: reload keeps them, Back works, links can be shared,
  // and after login you return to exactly the same list.
  const [searchParams, setSearchParams] = useSearchParams()
  const params: ListParams = {
    page: Math.max(1, Number(searchParams.get('page')) || 1),
    limit: PAGE_SIZE,
    search: searchParams.get('search') ?? '',
    sortBy: SORT_FIELDS.find((f) => f === searchParams.get('sortBy')) ?? 'name',
    order: searchParams.get('order') === 'desc' ? 'desc' : 'asc',
  }

  // Change some URL values, keep the rest. Empty values are removed from the URL.
  const updateParams = useCallback(
    (changes: Record<string, string | number | undefined>) => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined || value === '') next.delete(key)
          else next.set(key, String(value))
        }
        return next
      }, { replace: true }) // don't fill the Back button history with every key press
    },
    [setSearchParams],
  )

  // ─── 2. Search box: type freely, search 300ms after you stop ─────
  const [searchInput, setSearchInput] = useState(params.search)
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300)
  useEffect(() => {
    if (debouncedSearch !== params.search) {
      updateParams({ search: debouncedSearch, page: undefined }) // new search → back to page 1
    }
  }, [debouncedSearch, params.search, updateParams])

  // ─── 3. Load the data (TanStack Query) ───────────────────────────
  const { data, isPending, isError, error, refetch, isFetching } = useEmployees(params)
  // Past the last page (e.g. you deleted the only row on page 3, or typed ?page=99)?
  // Jump to the last page that exists.
  useEffect(() => {
    if (data && data.page > data.totalPages) {
      updateParams({ page: data.totalPages === 1 ? undefined : data.totalPages })
    }
  }, [data, updateParams])

  const deleteMutation = useDeleteEmployee()
  const [deleteError, setDeleteError] = useState<string | null>(null)

  function handleSort(field: SortField) {
    // Same column again → flip the direction. New column → start ascending.
    const order = params.sortBy === field && params.order === 'asc' ? 'desc' : 'asc'
    updateParams({ sortBy: field, order, page: undefined })
  }

  function handleDelete(employee: Employee) {
    // A simple confirmation step (the browser's built-in dialog).
    if (!window.confirm(`Delete ${employee.name}? This cannot be undone.`)) return

    setDeleteError(null)
    deleteMutation.mutate(employee.id, {
      onError: (err) =>
        setDeleteError(`Could not delete ${employee.name}: ${getErrorMessage(err)}. The row was restored.`),
    })
  }

  // ─── 4. Draw: one of loading / error / empty / table ─────────────
  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Employees</h1>
          <p className="muted">Search, sort and manage your team.</p>
        </div>
        {/* Admins only: not rendered at all for the "user" role */}
        <Can permission="employee:create">
          <Link to="/employees/new" className="button button-primary">Add employee</Link>
        </Can>
      </div>

      {deleteError && (
        <p className="error" role="alert" style={{ marginBottom: '1rem' }}>
          {deleteError}
        </p>
      )}

      <div className="card">
        <div className="toolbar">
          <label htmlFor="search" className="visually-hidden">Search</label>
          <input
            id="search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="🔍  Search by name, email or department"
          />
          {/* Shown during background refreshes (page 2 loading while page 1 is still visible) */}
          {isFetching && !isPending && <span className="muted">Updating…</span>}
          {data && (
            <span className="count muted">
              {data.total} employee{data.total === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {isPending ? (
          // LOADING: first load, nothing to show yet
          <p className="state-message muted" role="status">Loading employees…</p>
        ) : isError ? (
          // ERROR: say what went wrong, and offer a way out
          <div role="alert" className="error-box">
            <p>Could not load employees: {getErrorMessage(error)}</p>
            <button type="button" onClick={() => refetch()}>Try again</button>
          </div>
        ) : data.data.length === 0 ? (
          // EMPTY: loaded fine, but nothing matches
          <p className="state-message muted" role="status">
            {params.search ? `No employees match "${params.search}".` : 'No employees yet.'}
          </p>
        ) : (
          <>
            <EmployeeTable
              employees={data.data}
              sortBy={params.sortBy}
              order={params.order}
              onSort={handleSort}
              onDelete={handleDelete}
            />
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onPageChange={(page) => updateParams({ page: page === 1 ? undefined : page })}
            />
          </>
        )}
      </div>
    </section>
  )
}
