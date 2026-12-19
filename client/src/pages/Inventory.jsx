import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Package, Search, Warehouse } from 'lucide-react';
import { api, money } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api(`/inventory?search=${encodeURIComponent(search)}`).then(setItems).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
  }, [search]);
  const stats = useMemo(() => ({
    total: items.length,
    low: items.filter((item) => item.status === 'Low Stock').length,
    out: items.filter((item) => item.status === 'Out of Stock').length,
  }), [items]);
  return <div className="page-stack">
    <div className="list-toolbar"><div><div className="list-count">Stock overview</div><div className="list-caption">Current quantities and stock alerts, updated after each sale.</div></div></div>
    <div className="inventory-summary"><div className="surface inventory-metric"><span className="stat-icon mint"><Package size={18} /></span><div><strong>{stats.total}</strong><span>Products tracked</span></div></div><div className="surface inventory-metric"><span className="stat-icon peach"><AlertTriangle size={18} /></span><div><strong>{stats.low}</strong><span>Need restocking</span></div></div><div className="surface inventory-metric"><span className="stat-icon rose"><Warehouse size={18} /></span><div><strong>{stats.out}</strong><span>Out of stock</span></div></div></div>
    <section className="surface list-surface"><div className="table-toolbar"><div className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products or SKU…" aria-label="Search inventory" /></div><div className="stock-legend"><span><i className="legend-green" /> In stock</span><span><i className="legend-amber" /> Low stock</span><span><i className="legend-red" /> Out</span></div></div>{error && <div className="inline-error">{error}</div>}
      {loading ? <div className="page-loading"><div className="loader" />Loading inventory…</div> : items.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>PRODUCT</th><th>SKU</th><th>CATEGORY</th><th>AVAILABLE</th><th>SELLING PRICE</th><th>STATUS</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><div className="product-cell"><div className="product-thumb">{item.name.slice(0, 1)}</div><strong>{item.name}</strong></div></td><td><span className="sku-text">{item.sku}</span></td><td>{item.category_name}</td><td><strong className={item.quantity <= item.low_stock_threshold ? 'quantity-alert' : ''}>{item.quantity}</strong><span className="muted-cell"> / alert at {item.low_stock_threshold}</span></td><td className="amount-cell">{money(item.selling_price)}</td><td><span className={`badge ${item.status === 'In Stock' ? 'badge-green' : item.status === 'Low Stock' ? 'badge-amber' : 'badge-red'}`}><i />{item.status}</span></td></tr>)}</tbody></table></div> : <EmptyState title={search ? 'No matching products' : 'No inventory to show'} message={search ? 'Try another product name or SKU.' : 'Add products to start tracking stock.'} />}
    </section>
  </div>;
}
