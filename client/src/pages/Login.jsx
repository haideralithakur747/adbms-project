import { lazy, Suspense, useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Store } from 'lucide-react';
import { api } from '../api.js';
import { reducedMotion, webglOK } from '../three/env.js';
import ThemeToggle from '../components/ThemeToggle.jsx';

const HeroScene = lazy(() => import('../three/HeroScene.jsx'));
const canRender3D = () => webglOK() && !reducedMotion();

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await api('/auth/login', { method: 'POST', body: { email, password } });
      localStorage.setItem('dukaan360_token', result.token);
      onLogin(result.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return <main className="login-page">
    <div className="login-brand"><div className="brand-mark"><span>D</span><i /></div><div className="brand-copy"><strong>dukaan<span>360</span></strong><small>RETAIL OPERATIONS</small></div></div>
    <div className="login-theme"><ThemeToggle /></div>
    <div className="login-layout">
      <section className="login-visual">
        {canRender3D() && <div className="hero-canvas"><Suspense fallback={null}><HeroScene /></Suspense></div>}
        <div className="visual-content"><div className="visual-kicker"><span /> WELCOME TO YOUR STORE</div><h1>Your shop, <em>open and in control.</em></h1><p>From the first sale of the day to the last item on the shelf, run your whole store from one counter.</p>
          <div className="visual-chips"><span>Live stock</span><span>Fast billing</span><span>Smart reports</span></div>
          <div className="visual-foot"><div className="avatar-stack"><span>F</span><span>A</span><span>S</span></div><span>Made for local shops, built for growth</span></div>
        </div><div className="visual-watermark">360</div>
      </section>
      <section className="login-panel">
        <div className="login-form-wrap"><div className="login-mobile-icon"><Store size={22} /></div><div className="login-eyebrow">WELCOME BACK</div><h2>Sign in to Dukaan360</h2><p className="login-subtitle">Enter your details to open your dashboard or account.</p>
          <form onSubmit={submit} className="login-form">
            {error && <div className="form-alert">{error}</div>}
            <label htmlFor="email">Email address</label><div className="input-wrap"><Mail size={18} /><input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@yourstore.pk" autoComplete="email" required /></div>
            <div className="label-row"><label htmlFor="password">Password</label></div><div className="input-wrap"><LockKeyhole size={18} /><input id="password" type={visible ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" minLength="8" required /><button className="password-toggle" type="button" aria-label="Toggle password visibility" onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            <button type="submit" className="button button-primary login-submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}{!loading && <ArrowRight size={17} />}</button>
          </form>
          <div className="login-secure"><LockKeyhole size={14} /><span>Your information is encrypted and secure</span></div>
          <div className="login-help">Staff and customers sign in here. Need an account? Ask the store.</div>
        </div><div className="login-copyright">© {new Date().getFullYear()} Dukaan360 <span>·</span> Retail, made simple.</div>
      </section>
    </div>
  </main>;
}
