import { Link } from 'react-router-dom'
import type { SortField, SortOrder } from '../api/employees'
import Can from '../auth/Can'
import type { Employee } from '../types'

// PROPS: the inputs a parent gives to this component, like arguments to a function.
interface EmployeeTableProps {
  employees: Employee[]
  sortBy: SortField
  order: SortOrder
  onSort: (field: SortField) => void // "tell the parent the user clicked a column"
  onDelete: (employee: Employee) => void
}

// The clickable column titles. "Employee" shows the name with the email under it, and sorts by name.
const COLUMNS: { field: SortField; label: string }[] = [
  { field: 'name', label: 'Employee' },
  { field: 'phone', label: 'Phone' },
  { field: 'department', label: 'Department' },
  { field: 'position', label: 'Position' },
  { field: 'salary', label: 'Salary' },
  { field: 'hireDate', label: 'Hired' },
  { field: 'status', label: 'Status' },
]

// This component only DRAWS. It doesn't fetch, sort or delete anything itself:
// it tells its parent through onSort / onDelete. ("Presentational component".)
export default function EmployeeTable({ employees, sortBy, order, onSort, onDelete }: EmployeeTableProps) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {COLUMNS.map(({ field, label }) => {
              const active = sortBy === field
              return (
                // aria-sort tells screen readers how the table is sorted
                <th key={field} aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" className="sort-button" onClick={() => onSort(field)}>
                    {label} {active ? (order === 'asc' ? '▲' : '▼') : ''}
                  </button>
                </th>
              )
            })}
            <th>
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {/* LISTS: one row per employee. `key` = a stable id. */}
          {employees.map((employee) => (
            <tr key={employee.id}>
              <td>
                <div className="name-cell">{employee.name}</div>
                <div className="cell-sub muted">{employee.email}</div>
              </td>
              <td>{employee.phone}</td>
              <td><span className="badge">{employee.department}</span></td>
              <td>{employee.position}</td>
              <td>{formatSalary(employee.salary)}</td>
              <td>{employee.hireDate}</td>
              <td>
                {/* "On leave" → class "status-on-leave" → amber colour (see index.css) */}
                <span className={`badge status-${employee.status.toLowerCase().replace(/\s+/g, '-')}`}>
                  {employee.status}
                </span>
              </td>
              <td className="actions">
                {/* Not rendered at all for the "user" role */}
                <Can permission="employee:update">
                  <Link to={`/employees/${employee.id}/edit`} aria-label={`Edit ${employee.name}`}>
                    Edit
                  </Link>
                </Can>
                <Can permission="employee:delete">
                  <button type="button" className="link-button danger" onClick={() => onDelete(employee)}
                    aria-label={`Delete ${employee.name}`}>
                    Delete
                  </button>
                </Can>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// A normal helper function: 85000 → "₹85,000"
function formatSalary(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}
