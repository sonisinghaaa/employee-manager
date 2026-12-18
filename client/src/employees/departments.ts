// Must match DEPARTMENTS and STATUSES in server/src/db.ts (the server rejects anything else).
export const DEPARTMENTS = ['Engineering', 'Sales', 'Marketing', 'HR', 'Finance', 'Support'] as const
export const STATUSES = ['Active', 'On leave', 'Inactive'] as const
