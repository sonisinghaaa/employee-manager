import { Link, useNavigate, useParams } from 'react-router-dom'
import { getErrorMessage } from '../api/errors'
import EmployeeForm from '../components/EmployeeForm'
import type { EmployeeFormInput } from '../employees/employeeSchema'
import { useCreateEmployee, useEmployee, useUpdateEmployee } from '../employees/queries'

// One route file, two modes. The URL decides:
//   /employees/new      → no :id → Add
//   /employees/7/edit   → id = "7" → Edit
export default function EmployeeFormPage() {
  const { id } = useParams()
  return id ? <EditEmployee id={id} /> : <AddEmployee />
}

const EMPTY: EmployeeFormInput = {
  name: '',
  email: '',
  phone: '',
  department: '', // nothing chosen yet; the form will insist
  position: '',
  salary: '',
  hireDate: '',
  status: 'Active', // a new employee is usually active
}

function AddEmployee() {
  const navigate = useNavigate()
  const create = useCreateEmployee()

  return (
    <section>
      <div className="page-header">
        <div>
          <Link to="/employees">← Back to employees</Link>
          <h1>Add employee</h1>
        </div>
      </div>
      <EmployeeForm
        defaultValues={EMPTY}
        submitLabel="Create employee"
        onSubmit={async (values) => {
          // mutateAsync returns a Promise, so the form can show "Saving…" and catch errors
          await create.mutateAsync(values)
          navigate('/employees')
        }}
      />
    </section>
  )
}

function EditEmployee({ id }: { id: string }) {
  const navigate = useNavigate()
  const { data: employee, isPending, isError, error } = useEmployee(id)
  const update = useUpdateEmployee(id)

  if (isPending) return <p className="state-message muted" role="status">Loading employee…</p>

  if (isError) {
    return (
      <section role="alert" className="card empty-state">
        <h1>Could not load employee #{id}</h1>
        <p>{getErrorMessage(error)}</p>
        <Link to="/employees">← Back to the list</Link>
      </section>
    )
  }

  const { id: _id, ...values } = employee // the form doesn't edit the id
  return (
    <section>
      <div className="page-header">
        <div>
          <Link to="/employees">← Back to employees</Link>
          <h1>Edit employee #{id}</h1>
        </div>
      </div>
      <EmployeeForm
        defaultValues={{ ...values, salary: String(values.salary) }}
        submitLabel="Save changes"
        onSubmit={async (changes) => {
          await update.mutateAsync(changes)
          navigate('/employees')
        }}
      />
    </section>
  )
}
