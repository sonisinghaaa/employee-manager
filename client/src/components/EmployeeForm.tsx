import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { applyServerErrors } from '../auth/formErrors'
import { DEPARTMENTS, STATUSES } from '../employees/departments'
import { employeeSchema, type EmployeeFormInput, type EmployeeFormValues } from '../employees/employeeSchema'
import FormField from './FormField'

interface EmployeeFormProps {
  defaultValues: EmployeeFormInput
  submitLabel: string
  onSubmit: (values: EmployeeFormValues) => Promise<unknown>
}

// The same form for "Add" and "Edit". Only the starting values and the
// submit action differ, and the page decides those.
export default function EmployeeForm({ defaultValues, submitLabel, onSubmit }: EmployeeFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormInput, unknown, EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    mode: 'onTouched',
    defaultValues,
  })

  async function submit(values: EmployeeFormValues) {
    try {
      await onSubmit(values)
    } catch (error) {
      // e.g. 409 "An employee with this email already exists" → under the email field
      applyServerErrors(error, setError, ['name', 'email', 'phone', 'department', 'position', 'salary', 'hireDate', 'status'])
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="card form-card">
      {/* Two columns of fields on wide screens, one column on phones */}
      <div className="form-grid">
        <FormField id="name" label="Name" error={errors.name?.message} registration={register('name')} />
        <FormField id="email" label="Email" type="email" error={errors.email?.message} registration={register('email')} />
        <FormField id="phone" label="Phone" type="tel" autoComplete="tel"
          error={errors.phone?.message} registration={register('phone')} />
        <FormField id="department" label="Department" options={DEPARTMENTS}
          error={errors.department?.message} registration={register('department')} />
        <FormField id="position" label="Position" error={errors.position?.message} registration={register('position')} />
        <FormField id="salary" label="Salary (₹ per month)" type="number"
          error={errors.salary?.message} registration={register('salary')} />
        <FormField id="hireDate" label="Hire date" type="date"
          error={errors.hireDate?.message} registration={register('hireDate')} />
        <FormField id="status" label="Status" options={STATUSES}
          error={errors.status?.message} registration={register('status')} />
      </div>

      {errors.root?.server && (
        <p className="error" role="alert">
          {errors.root.server.message}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
        <Link to="/employees" className="button">Cancel</Link>
      </div>
    </form>
  )
}
