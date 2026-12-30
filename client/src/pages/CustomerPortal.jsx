import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Heart, LogOut, Receipt, ShoppingBag, Wallet, CalendarClock, UserRound } from 'lucide-react';
import { api, dateTime, money } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import Profile from './Profile.jsx';
import { tiltHandlers } from '../components/Tilt.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { reducedMotion, webglOK } from '../three/env.js';

const SalesBars3D = lazy(() => import('../three/SalesBars3D.jsx'));
const AmbientBg = lazy(() => import('../three/AmbientBg.jsx'));
const shortDate = (value) => new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short' }).format(new Date(value));

function OrderDetail({ id, onClose }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api(`/portal/orders/${id}`).then(setOrder).catch((e) => setError(e.message)); }, [id]);
  return <Modal title={`Order #${String(id).padStart(5, '0')}`} onClose={onClose}>
    {error && <div className="form-alert">{error}</div>}
    {!order && !error && <div className="page-loading"><div className="loader" />Loading order…</div>}
    {order && <>
      <div className="sale-detail-meta">{dateTime(order.date)}</div>
      <div className="sale-detail-items">{order.items.map((item) => <div key={item.sku}><span><strong>{item.name}</strong><small>{item.quantity} × {money(item.unit_price)}</small></span><strong>{money(item.subtotal)}</strong></div>)}</div>
      <div className="sale-detail-total"><span>Total paid</span><strong>{money(order.total)}</strong></div>
    </>}
  </Modal>;
}

export default function CustomerPortal({ user, onLogout, onUserUpdate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [openOrder, setOpenOrder] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const show3D = webglOK();
  useEffect(() => { api('/portal/overview').then(setData).catch((e) => setError(e.message)); }, []);

  // oldest → newest, last 7 orders, as bars
  const trend = useMemo(() => (data ? [...data.orders].slice(0, 7).reverse().map((o) => ({ day: shortDate(o.date), revenue: Number(o.total) })) : []), [data]);
  const first = (user?.name || 'there').split(' ')[0];

  const cards = data ? [
    { title: 'Total spent', value: money(data.stats.totalSpent), icon: Wallet, style: 'lavender' },
    { title: 'Orders placed', value: data.stats.orders.toLocaleString(), icon: Receipt, style: 'peach' },
    { title: 'Items bought', value: data.stats.itemsBought.toLocaleString(), icon: ShoppingBag, style: 'green' },
    { title: 'Last purchase', value: data.stats.lastOrder ? shortDate(data.stats.lastOrder) : '—', icon: CalendarClock, style: 'blue' },
  ] : [];

  return <div className="portal-shell">
    {show3D && !reducedMotion() && <div className="ambient-canvas" aria-hidden="true"><Suspense fallback={null}><AmbientBg /></Suspense></div>}
    <header className="portal-top">
      <div className="brand-mark"><span>D</span><i /></div><div className="brand-copy"><strong>dukaan<span>360</span></strong><small>MY ACCOUNT</small></div>
      <div className="spacer" />
      <ThemeToggle /><div className="portal-user"><div className="avatar avatar-small">{(user?.name || 'C').slice(0, 1).toUpperCase()}</div><span>{user?.name}</span></div><button className="button button-secondary" onClick={() => setProfileOpen(true)}><UserRound size={15} /> Profile</button>
      <button className="button button-secondary" onClick={onLogout}><LogOut size={15} /> Sign out</button>
    </header>
    <main className="portal-main">
      <div className="portal-hello"><div className="eyebrow">CUSTOMER PORTAL</div><h1>Welcome back, {first} ✦</h1><p>Your purchase history and spending at the store, all in one place.</p></div>
      {error && <div className="page-error">{error}</div>}
      {!data && !error && <div className="page-loading"><div className="loader" />Loading your account…</div>}
      {data && <>
        <section className="portal-stats">{cards.map(({ title, value, icon: Icon, style }) => <div className="stat-card tilt" key={title} {...tiltHandlers()}><div className="stat-top"><span className={`stat-icon ${style}`}><Icon size={18} strokeWidth={2} /></span></div><strong className="stat-value">{value}</strong><span className="stat-label">{title}</span></div>)}</section>
        <section className="portal-grid">
          <div className="surface"><div className="section-heading"><div><div className="section-eyebrow">SPENDING</div><h2>Your recent orders</h2></div><span className="period-pill"><span /> Last {trend.length || 0} orders</span></div>
            {trend.length ? <div className="chart-area">{show3D ? <div className="chart-3d"><Suspense fallback={<div className="page-loading"><div className="loader" /></div>}><SalesBars3D data={trend} /></Suspense><span className="chart-hint">Drag to rotate · hover a bar</span></div> : <div className="data-note">3D view needs WebGL. See your orders below.</div>}</div> : <EmptyState title="No purchases yet" message="Once you shop with us, your orders will appear here." />}
            <div className="chart-footnote"><span><i className="legend-dot" /> Order total</span><span>Amounts in PKR</span></div>
          </div>
          <div className="surface"><div className="section-heading"><div><div className="section-eyebrow">YOUR FAVOURITES</div><h2>Most bought</h2></div><Heart size={18} color="#f472b6" /></div>
            {data.favourites.length ? data.favourites.map((f) => <div className="fav-row" key={f.id}><span className="product-initial">{f.name.slice(0, 1)}</span><div><strong>{f.name}</strong><small>{f.category}</small></div><b>{Number(f.units)} bought</b></div>) : <EmptyState title="Nothing here yet" message="Your most-bought products will show up here." />}
            <div className="hint-row">Member since {shortDate(data.profile.member_since)} · Avg. order {money(data.stats.averageOrder)}</div>
          </div>
        </section>
        <section className="surface" style={{ padding: 18 }}><div className="section-heading"><div><div className="section-eyebrow">HISTORY</div><h2>All orders</h2></div></div>
          {data.orders.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>ORDER</th><th>DATE</th><th>ITEMS</th><th className="align-right">TOTAL</th></tr></thead><tbody>{data.orders.map((o) => <tr className="clickable-row" key={o.id} onClick={() => setOpenOrder(o.id)}><td><span className="sale-ref">#{String(o.id).padStart(5, '0')}</span></td><td className="muted-cell">{dateTime(o.date)}</td><td>{Number(o.item_count)}</td><td className="align-right amount-cell">{money(o.total)}</td></tr>)}</tbody></table></div> : <EmptyState title="No orders yet" message="Your completed purchases will be listed here." />}
        </section>
      </>}
    </main>
    {openOrder && <OrderDetail id={openOrder} onClose={() => setOpenOrder(null)} />}
    {profileOpen && <Modal title="Your profile" onClose={() => setProfileOpen(false)}><Profile user={user} onUserUpdate={onUserUpdate} /></Modal>}
  </div>;
}
