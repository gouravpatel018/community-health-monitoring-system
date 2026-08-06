import React from 'react';
import { useState } from 'react';
import { Activity, LockKeyhole, Mail, UserPlus } from 'lucide-react';
import { useAuth } from '../state/AuthContext.jsx';
import { ErrorBlock } from '../components/AsyncState.jsx';
import { FormField, SelectInput, TextInput } from '../components/FormField.jsx';

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'PATIENT',
  });

  const setValue = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
      } else {
        await register(form);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen">
      <section className="auth-panel">
        <div className="auth-copy">
          <Activity size={42} />
          <h1>HealthNet</h1>
          <p>Patient reporting, doctor appointments, outbreak alerts, chat, and video meetings in one working frontend.</p>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="segmented">
            <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
              <LockKeyhole size={16} />
              Login
            </button>
            <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>
              <UserPlus size={16} />
              Register
            </button>
          </div>

          {mode === 'register' && (
            <>
              <FormField label="Name">
                <TextInput value={form.name} onChange={(e) => setValue('name', e.target.value)} required />
              </FormField>
              <FormField label="Role">
                <SelectInput value={form.role} onChange={(e) => setValue('role', e.target.value)}>
                  <option value="PATIENT">Patient</option>
                  <option value="DOCTOR">Doctor</option>
                </SelectInput>
              </FormField>
            </>
          )}

          <FormField label="Email">
            <div className="input-with-icon">
              <Mail size={16} />
              <TextInput type="email" value={form.email} onChange={(e) => setValue('email', e.target.value)} required />
            </div>
          </FormField>
          <FormField label="Password">
            <TextInput type="password" value={form.password} onChange={(e) => setValue('password', e.target.value)} required />
          </FormField>

          <ErrorBlock error={error} />
          <button className="primary-button" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create account'}
          </button>
        </form>
      </section>
    </main>
  );
}
