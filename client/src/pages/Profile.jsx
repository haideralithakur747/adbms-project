import { useState } from 'react';
import { api } from '../api.js';

export default function Profile({ user, onUserUpdate }) {
  const [form, setForm] = useState({ name: user.name, email: user.email, currentPassword: '', newPassword: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const result = await api('/auth/profile', { method: 'PUT', body: form });
      onUserUpdate(result.user);
      setForm((current) => ({ ...current, name: result.user.name, email: result.user.email, currentPassword: '', newPassword: '' }));
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="surface profile-card">
    <div className="section-heading"><div><div className="section-eyebrow">ACCOUNT</div><h2>Your profile</h2></div><span className="count-pill">{user.role === 'admin' ? 'Administrator' : user.role === 'customer' ? 'Customer' : 'Staff'}</span></div>
    <p className="list-caption">Update your account details. To change your password, enter your current password and choose a new one.</p>
    <form className="record-form" onSubmit={submit}>
      {error && <div className="form-alert">{error}</div>}
      {message && <div className="form-success" role="status">{message}</div>}
      <div className="form-grid">
        <label className="form-field" htmlFor="profile-name">Full name
          <input id="profile-name" name="name" value={form.name} onChange={update} required maxLength="120" autoComplete="name" />
        </label>
        <label className="form-field" htmlFor="profile-email">Email address
          <input id="profile-email" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" />
        </label>
        <label className="form-field" htmlFor="current-password">Current password
          <input id="current-password" name="currentPassword" type="password" value={form.currentPassword} onChange={update} autoComplete="current-password" />
        </label>
        <label className="form-field" htmlFor="new-password">New password
          <input id="new-password" name="newPassword" type="password" value={form.newPassword} onChange={update} minLength="8" autoComplete="new-password" />
        </label>
      </div>
      <div className="modal-actions"><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
    </form>
  </section>;
}
