import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import { reducedMotion, webglOK } from './three/env.js';

const AmbientBg = lazy(() => import('./three/AmbientBg.jsx'));

const Login = lazy(() => import('./pages/Login.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const ManagePage = lazy(() => import('./pages/ManagePage.jsx'));
const Inventory = lazy(() => import('./pages/Inventory.jsx'));
const Sales = lazy(() => import('./pages/Sales.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const CustomerPortal = lazy(() => import('./pages/CustomerPortal.jsx'));
const PageLoader = () => <div className="page-loading"><div className="loader" />Loading page…</div>;

function ProtectedLayout({ user, onLogout, onUserUpdate, children }) {
  const [mobileNav, setMobileNav] = useState(false);
  return <div className="app-shell">{webglOK() && !reducedMotion() && <div className="ambient-canvas" aria-hidden="true"><Suspense fallback={null}><AmbientBg /></Suspense></div>}<Sidebar user={user} onLogout={onLogout} open={mobileNav} onClose={() => setMobileNav(false)} /><div className="main-area"><Topbar user={user} onLogout={onLogout} onMenu={() => setMobileNav(true)} /><main className="page-content">{children}</main><footer className="app-footer"><span>© {new Date().getFullYear()} Dukaan360</span><span>Made for the heart of your business <span className="footer-heart">♥</span></span></footer></div></div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('dukaan360_token');
    if (!token) { setChecking(false); return; }
    api('/auth/me').then((result) => setUser(result.user)).catch(() => localStorage.removeItem('dukaan360_token')).finally(() => setChecking(false));
  }, []);

  const logout = () => {
    localStorage.removeItem('dukaan360_token');
    setUser(null);
    navigate('/login');
  };
  if (checking) return <div className="loading-screen"><div className="loader" />Loading your workspace</div>;

  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/" replace /> : <Suspense fallback={<div className="loading-screen"><div className="loader" />Loading sign in…</div>}><Login onLogin={setUser} /></Suspense>} />
    <Route path="/*" element={user?.role === 'customer' ? <Suspense fallback={<div className="loading-screen"><div className="loader" />Loading your account</div>}><CustomerPortal user={user} onLogout={logout} onUserUpdate={setUser} /></Suspense> : user ? <ProtectedLayout user={user} onLogout={logout} onUserUpdate={setUser}><Routes>
      <Route path="/" element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
      <Route path="/products" element={<Suspense fallback={<PageLoader />}><ManagePage resource="products" user={user} /></Suspense>} />
      <Route path="/categories" element={<Suspense fallback={<PageLoader />}><ManagePage resource="categories" user={user} /></Suspense>} />
      <Route path="/customers" element={<Suspense fallback={<PageLoader />}><ManagePage resource="customers" user={user} /></Suspense>} />
      <Route path="/inventory" element={<Suspense fallback={<PageLoader />}><Inventory /></Suspense>} />
      <Route path="/sales" element={<Suspense fallback={<PageLoader />}><Sales user={user} /></Suspense>} />
      <Route path="/reports" element={<Suspense fallback={<PageLoader />}><Reports /></Suspense>} />
      <Route path="/profile" element={<Suspense fallback={<PageLoader />}><Profile user={user} onUserUpdate={onUserUpdate} /></Suspense>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></ProtectedLayout> : <Navigate to="/login" replace />} />
  </Routes>;
}
