// Shown instead of a library panel when you're not logged in with a real account.

import { Link } from 'react-router'
import { useAuth } from '../../auth'

export default function AccountNeeded({ what }: { what: string }) {
  const { user } = useAuth()
  return (
    <div className="account-needed">
      <strong>Create a free account to {what}</strong>
      <span className="muted small">
        {user?.guest
          ? "You're playing as a guest. Guests can't log back in, so anything saved would be lost."
          : 'Your saved analyses and collections are kept with your account, on every device you log in from.'}
      </span>
      <Link to="/login?next=/analyze" className="btn primary">{user?.guest ? 'Create an account' : 'Sign up or log in'}</Link>
    </div>
  )
}
