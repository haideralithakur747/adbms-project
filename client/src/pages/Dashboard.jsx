import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, CircleDollarSign, Package, Plus, ShoppingBag, Users, Warehouse } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TiltLink } from '../components/Tilt.jsx';
import { webglOK } from '../three/env.js';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, dateTime, money } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';

const SalesBars3D = lazy(() => import('../three/SalesBars3D.jsx'));
const StoreScene = lazy(() => import('../three/HeroScene.jsx'));

const cards = [
  { key: 'totalProducts', title: 'Total products', icon: Package, style: 'mint', route: '/products', format: (value) => Number(value || 0).toLocaleString() },
  { key: 'totalCategories', title: 'Categories', icon: Boxes, style: 'lavender', route: '/categories', format: (value) => Number(value || 0).toLocaleString() },
  { key: 'totalCustomers', title: 'Customers', icon: Users, style: 'peach', route: '/customers', format: (value) => Number(value || 0).toLocaleString() },
  { key: 'todaySales', title: "Today's sales", icon: CircleDollarSign, style: 'blue', route: '/sales', format: money },
  { key: 'totalRevenue', title: 'Total revenue', icon: ShoppingBag, style: 'green', route: '/reports', format: money },
  { key: 'lowStockProducts', title: 'Low stock items', icon: Warehouse, style: 'rose', route: '/inventory', format: (value) => Number(value || 0).toLocaleString() },
];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><span>{label}</span><strong>{money(payload[0].value)}</strong></div>;
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [view, setView] = useState(webglOK() ? '3d' : '2d');
  useEffect(() => { api('/dashboard').then(setData).catch((requestError) => setError(requestError.message)); }, []);

  if (error) return <div className="page-error">{error}<button onClick={() => window.location.reload()}>Retry</button></div>;
  if (!data) return <div className="page-loading"><div className="loader" />Loading store data…</div>;
  return <div className="page-stack">
    <div className="dashboard-actions"><div className="data-note"><span className="live-dot" /> Live data <span>·</span> Connected to your store database</div><div className="action-group"><Link to="/products" className="button button-secondary"><Plus size={16} /> Add product</Link><Link to="/sales" className="button button-primary"><CircleDollarSign size={16} /> Record a sale</Link></div></div>
    <section className="stat-grid">{cards.map(({ key, title, icon: Icon, style, route, format }) => <TiltLink className="stat-card" to={route} key={key}><div className="stat-top"><span className={`stat-icon ${style}`}><Icon size={18} strokeWidth={2} /></span><span className="stat-period">{key === 'todaySales' ? 'TODAY' : key === 'totalRevenue' ? 'ALL TIME' : 'IN STORE'}</span></div><strong className="stat-value">{format(data.stats[key])}</strong><span className="stat-label">{title}<ArrowUpRight size={14} /></span></TiltLink>)}</section>
    <section className="dashboard-grid">
      <div className="surface chart-card"><div className="section-heading"><div><div className="section-eyebrow">PERFORMANCE</div><h2>Sales overview</h2></div><div className="chart-tools"><div className="view-toggle"><button className={view === '3d' ? 'on' : ''} onClick={() => setView('3d')}>3D</button><button className={view === '2d' ? 'on' : ''} onClick={() => setView('2d')}>2D</button></div><span className="period-pill"><span /> Last 7 days</span></div></div><div className="chart-total">{money(data.salesTrend.reduce((sum, item) => sum + Number(item.revenue), 0))}<span> revenue this week</span></div><div className="chart-area">{view === '3d' ? <div className="chart-3d"><Suspense fallback={<div className="page-loading"><div className="loader" /></div>}><SalesBars3D data={data.salesTrend} /></Suspense><span className="chart-hint">Drag to rotate · hover a bar</span></div> : <ResponsiveContainer width="100%" height="100%"><AreaChart data={data.salesTrend} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}><defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.19} /><stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="rgba(98,72,150,.12)" strokeDasharray="3 5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#8f84a8", fontSize: 11, fontFamily: 'DM Sans' }} dy={11} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#8f84a8", fontSize: 10, fontFamily: 'DM Sans' }} tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="revenue" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#salesFill)" activeDot={{ r: 5, fill: '#8b5cf6', stroke: "#ffffff", strokeWidth: 3 }} /></AreaChart></ResponsiveContainer>}</div><div className="chart-footnote"><span><i className="legend-dot" /> Sales revenue</span><span>Amounts in PKR</span></div></div>
      <div className="surface stock-card"><div className="section-heading"><div><div className="section-eyebrow">NEEDS ATTENTION</div><h2>Stock alerts</h2></div><Link className="text-link" to="/inventory">View all <ArrowRight size={14} /></Link></div><div className="stock-list">{data.lowStock.length ? data.lowStock.map((item) => <div className="stock-row" key={item.id}><div className="product-initial">{item.name.slice(0, 1)}</div><div className="stock-name"><strong>{item.name}</strong><span>{item.category}</span></div><span className={`stock-count ${item.quantity === 0 ? 'stock-zero' : ''}`}>{item.quantity}<small> left</small></span></div>) : <EmptyState title="All shelves looking good" message="No products are at or below their reorder threshold." />}</div><Link className="stock-footer" to="/inventory"><span className="stock-footer-icon"><Warehouse size={15} /></span><span>Inventory overview</span><ArrowRight size={15} /></Link></div>
      <div className="surface recent-card"><div className="section-heading"><div><div className="section-eyebrow">LATEST ACTIVITY</div><h2>Recent sales</h2></div><Link className="text-link" to="/sales">All transactions <ArrowRight size={14} /></Link></div>{data.recentSales.length ? <div className="table-scroll"><table className="data-table compact-table"><thead><tr><th>TRANSACTION</th><th>CUSTOMER</th><th>DATE</th><th className="align-right">AMOUNT</th></tr></thead><tbody>{data.recentSales.map((sale) => <tr key={sale.id}><td><span className="sale-ref">#{String(sale.id).padStart(5, '0')}</span></td><td><span className="customer-cell"><span className="customer-avatar">{sale.customer.slice(0, 1)}</span>{sale.customer}</span></td><td className="muted-cell">{dateTime(sale.date)}</td><td className="align-right amount-cell">{money(sale.total)}</td></tr>)}</tbody></table></div> : <EmptyState title="No sales just yet" message="Your completed transactions will show up here." />}</div>
      <div className="surface top-products-card"><div className="section-heading"><div><div className="section-eyebrow">CUSTOMER FAVOURITES</div><h2>Top-selling products</h2></div><Link className="text-link" to="/reports">Reports <ArrowRight size={14} /></Link></div>{data.topProducts.length ? <div className="top-products-list">{data.topProducts.map((product, index) => <div className="top-product-row" key={product.id}><span className={`rank rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span><div className="top-product-copy"><strong>{product.name}</strong><span>{product.sku}</span></div><div className="top-product-volume"><strong>{Number(product.units_sold).toLocaleString()} <span>sold</span></strong><small>{money(product.revenue)}</small></div><div className="product-trend"><ArrowUpRight size={14} /></div></div>)}</div> : <EmptyState title="Your bestsellers will appear here" message="Record a sale to start tracking popular products." />}</div>
    </section>
    {webglOK() && <section className="surface store-card"><div className="section-heading"><div><div className="section-eyebrow">YOUR SHOP</div><h2>Your store in 3D</h2></div><span className="period-pill"><span /> {Number(data.stats.totalProducts).toLocaleString()} products on the shelves</span></div><div className="store-3d"><Suspense fallback={<div className="page-loading"><div className="loader" /></div>}><StoreScene variant="card" /></Suspense><span className="chart-hint">Drag to look around</span></div></section>}
  </div>;
}
