import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, KeyRound, LogOut, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { Button } from '../components/ui/button'
import { api, clearAccessToken, getErrorMessage } from '../lib/api'
import { logout } from '../store/authSlice'

export function ProfilePage() {
  const user = useSelector((state) => state.auth.user)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [passwordPending, setPasswordPending] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')
  const [passwords, setPasswords] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' })
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deletePending, setDeletePending] = useState(false)
  const dispatch = useDispatch()
  const navigate = useNavigate()

  async function handleLogout() {
    setPending(true)
    setError('')
    try {
      await api.post('/auth/logout')
      clearAccessToken()
      dispatch(logout())
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'The server could not end this session.'))
    } finally {
      setPending(false)
    }
  }

  async function handlePasswordReset(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (!user?.email) {
      setPasswordError('Your account email is unavailable. Sign in again and retry.')
      return
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError('The new password and confirmation do not match.')
      return
    }

    setPasswordPending(true)
    try {
      await api.post('/auth/reset-password', {
        email: user.email,
        oldPassword: passwords.oldPassword,
        newPassword: passwords.newPassword,
      })
      setPasswords({ oldPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordSuccess('Your password was updated.')
    } catch (requestError) {
      setPasswordError(getErrorMessage(requestError, 'Could not update your password.'))
    } finally {
      setPasswordPending(false)
    }
  }

  async function handleDeleteAccount() {
    setDeleteError('')
    setDeletePending(true)
    try {
      await api.delete('/auth/delete-account')
      clearAccessToken()
      dispatch(logout())
      navigate('/', { replace: true })
    } catch (requestError) {
      setDeleteError(getErrorMessage(requestError, 'Could not delete your account.'))
    } finally {
      setDeletePending(false)
    }
  }

  const userName = user?.userName || user?.username || user?.name || 'Cricket fan'
  const role = user?.role || 'fan'

  return (
    <div className="profile-page page-shell">
      <p className="eyebrow">YOUR KRICKBUZZ CARD</p>
      <div className="profile-card">
        <div className="profile-avatar"><UserRound size={30} /></div>
        <div className="profile-identity"><span className="profile-label">{role.toUpperCase()} ACCOUNT</span><h1>{userName}</h1><p>{user?.email || 'Your match-day profile'}</p></div>
        <span className="profile-spark"><ShieldCheck size={17} /></span>
      </div>
      {error && <div className="notice notice-error" role="alert">{error}</div>}
      <section className="profile-settings-card">
        <div className="profile-settings-heading"><span className="profile-stat-icon"><KeyRound size={17} /></span><div><h2>Change password</h2><p>Confirm your current password before choosing a new one.</p></div></div>
        <form className="profile-password-form" onSubmit={handlePasswordReset}>
          <label className="form-field"><span>Current password</span><input autoComplete="current-password" minLength={8} onChange={(event) => setPasswords((current) => ({ ...current, oldPassword: event.target.value }))} required type="password" value={passwords.oldPassword} /></label>
          <label className="form-field"><span>New password</span><input autoComplete="new-password" minLength={8} onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))} required type="password" value={passwords.newPassword} /></label>
          <label className="form-field"><span>Confirm new password</span><input autoComplete="new-password" minLength={8} onChange={(event) => setPasswords((current) => ({ ...current, confirmPassword: event.target.value }))} required type="password" value={passwords.confirmPassword} /></label>
          {passwordError && <p className="notice notice-error" role="alert">{passwordError}</p>}
          {passwordSuccess && <p className="profile-success" role="status">{passwordSuccess}</p>}
          <Button disabled={passwordPending} type="submit">{passwordPending ? 'Updating password…' : 'Update password'}</Button>
        </form>
      </section>
      <section className="profile-danger-card">
        <div className="profile-settings-heading"><span className="profile-danger-icon"><Trash2 size={17} /></span><div><h2>Delete account</h2><p>This permanently deletes your account. This action cannot be undone.</p></div></div>
        <label className="form-field"><span>Type DELETE to confirm</span><input autoComplete="off" onChange={(event) => setDeleteConfirmation(event.target.value)} value={deleteConfirmation} /></label>
        {deleteError && <p className="notice notice-error" role="alert">{deleteError}</p>}
        <Button className="profile-delete-button" disabled={deletePending || deleteConfirmation !== 'DELETE'} onClick={handleDeleteAccount} type="button" variant="destructive">{deletePending ? 'Deleting account…' : 'Delete my account'}</Button>
      </section>
      <Button variant="outline" className="logout-button" disabled={pending} onClick={handleLogout}><LogOut size={16} /> {pending ? 'Signing out…' : 'Sign out'} <ArrowUpRight size={15} /></Button>
    </div>
  )
}
