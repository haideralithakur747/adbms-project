import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Edit2, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { api, money } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import ProductPhoto from '../components/ProductPhoto.jsx';
import { useTheme } from '../theme.js';
import { webglOK } from '../three/env.js';

const ProductViewer3D = lazy(() => import('../three/ProductViewer3D.jsx'));

const configs = {
  products: { title: 'Products', singular: 'product', description: 'Manage your catalog, pricing, and product details.', columns: ['Product', 'SKU', 'Category', 'Purchase price', 'Selling price', 'Stock'], fields: [
    { key: 'name', label: 'Product name', required: true },
    { key: 'sku', label: 'SKU / barcode', required: true },
    { key: 'category_id', label: 'Category', type: 'category', required: true },
    { key: 'purchase_price', label: 'Purchase price (PKR)', type: 'number', required: true },
    { key: 'selling_price', label: 'Selling price (PKR)', type: 'number', required: true },
    { key: 'quantity', label: 'Available quantity', type: 'number', required: true },
    { key: 'low_stock_threshold', label: 'Low stock alert at', type: 'number' },
  ] },
  categories: { title: 'Categories', singular: 'category', description: 'Keep your product catalog organized by type.', columns: ['Category name', 'Description', 'Products'], fields: [
    { key: 'name', label: 'Category name', required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
  ] },
  customers: { title: 'Customers', singular: 'customer', description: 'Keep customer details close and build lasting relationships.', columns: ['Customer', 'Phone number', 'Email address', 'Address'], fields: [
    { key: 'name', label: 'Full name', required: true },
    { key: 'phone', label: 'Phone number', type: 'tel' },
    { key: 'email', label: 'Email address', type: 'email' },
    { key: 'password', label: 'Portal password (optional, min 8 chars)', type: 'password' },
    { key: 'address', label: 'Address', type: 'textarea' },
  ] },
};

function stockStatus(product) {
  if (Number(product.quantity) === 0) return ['Out of stock', 'badge-red'];
  if (Number(product.quantity) <= Number(product.low_stock_threshold)) return ['Low stock', 'badge-amber'];
  return ['In stock', 'badge-green'];
}

function RecordForm({ config, record, categories, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState(() => Object.fromEntries(config.fields.map((field) => [field.key, record?.[field.key] ?? (field.key === 'low_stock_threshold' ? 10 : '')])));
  const [error, setError] = useState('');
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event) {
    event.preventDefault();
    if (config.fields.some((field) => field.required && !String(form[field.key] ?? '').trim())) {
      setError('Please complete all required fields.'); return;
    }
    if (config === configs.products && Number(form.selling_price) < Number(form.purchase_price)) {
      setError('Selling price must be at least the purchase price.'); return;
    }
    setError('');
    await onSubmit(Object.fromEntries(Object.entries(form).map(([key, value]) => [key, ['purchase_price', 'selling_price', 'quantity', 'low_stock_threshold', 'category_id'].includes(key) ? Number(value) : value])));
  }
  return <form className="record-form" onSubmit={submit}>
    {error && <div className="form-alert">{error}</div>}
    <div className="form-grid">{config.fields.map((field) => <label key={field.key} className={`form-field ${field.type === 'textarea' ? 'field-full' : ''}`} htmlFor={field.key}>{field.label}{field.required && <i> *</i>}
      {field.type === 'category' ? <select id={field.key} value={form[field.key]} onChange={(event) => update(field.key, event.target.value)} required><option value="">Select a category</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select>
        : field.type === 'textarea' ? <textarea id={field.key} rows="3" value={form[field.key]} onChange={(event) => update(field.key, event.target.value)} placeholder={`Enter ${field.label.toLowerCase()}`} />
          : <input id={field.key} type={field.type || 'text'} autoComplete={field.type === 'password' ? 'new-password' : undefined} min={field.type === 'number' ? '0' : undefined} step={['purchase_price', 'selling_price'].includes(field.key) ? '0.01' : '1'} value={form[field.key]} onChange={(event) => update(field.key, event.target.value)} required={field.required} placeholder={`Enter ${field.label.toLowerCase()}`} />}
    </label>)}</div>
    <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : record ? 'Save changes' : `Add ${config.singular}`}</button></div>
  </form>;
}

export default function ManagePage({ resource, user }) {
  const config = configs[resource];
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ category_id: '', status: '' });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [theme] = useTheme();
  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search: query,
        page: String(pagination.page),
        limit: '10',
      });
      if (resource === 'products') {
        if (filters.category_id) params.set('category_id', filters.category_id);
        if (filters.status) params.set('status', filters.status);
      }
      const result = await api(`/${resource}?${params}`);
      setItems(result.items);
      setPagination(result.pagination);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [resource, query, filters, pagination.page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (resource === 'products') api('/categories').then((result) => setCategories(result.items)).catch((requestError) => setError(requestError.message)); }, [resource]);

  async function save(values) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      if (modal.record) await api(`/${resource}/${modal.record.id}`, { method: 'PUT', body: values });
      else await api(`/${resource}`, { method: 'POST', body: values });
      setModal(null);
      setSuccess(`${config.singular[0].toUpperCase()}${config.singular.slice(1)} ${modal.record ? 'updated' : 'added'} successfully.`);
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function remove(record) {
    if (!window.confirm(`Delete “${record.name}”? This action cannot be undone.`)) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api(`/${resource}/${record.id}`, { method: 'DELETE' });
      setSuccess(`${config.singular[0].toUpperCase()}${config.singular.slice(1)} deleted successfully.`);
      await load();
    }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  const cells = useMemo(() => ({
    products: (item) => <><td><div className="product-cell product-cell-link" onClick={() => setModal({ view: item })} title="Click to view in 3D"><ProductPhoto product={item} /><strong>{item.name}</strong></div></td><td><span className="sku-text">{item.sku}</span></td><td>{item.category_name}</td><td>{money(item.purchase_price)}</td><td className="amount-cell">{money(item.selling_price)}</td><td><span className={`badge ${stockStatus(item)[1]}`}><i />{stockStatus(item)[0]} <small>({item.quantity})</small></span></td></>,
    categories: (item) => <><td><strong className="table-primary">{item.name}</strong></td><td className="muted-cell">{item.description || '—'}</td><td><span className="count-pill">{item.product_count} products</span></td></>,
    customers: (item) => <><td><span className="customer-cell"><span className="customer-avatar">{item.name.slice(0, 1)}</span><strong>{item.name}</strong></span></td><td>{item.phone || '—'}</td><td>{item.email || '—'}{item.has_portal ? <span className="badge badge-green" style={{ marginLeft: 8 }}>Portal</span> : null}</td><td className="muted-cell address-cell">{item.address || '—'}</td></>,
  })[resource], [resource]);

  return <div className="page-stack">
    <div className="list-toolbar"><div><div className="list-count">{pagination.total.toLocaleString()} {config.title.toLowerCase()} <span>in your store</span></div><div className="list-caption">{config.description}</div></div><button className="button button-primary" onClick={() => setModal({ record: null })}><Plus size={16} /> Add {config.singular}</button></div>
    <section className="surface list-surface"><div className="table-toolbar"><div className="search-box"><Search size={16} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPagination((current) => ({ ...current, page: 1 })); }} placeholder={`Search ${config.title.toLowerCase()}…`} aria-label={`Search ${config.title}`} /></div>{resource === 'products' && <><label className="filter-field">Category<select value={filters.category_id} onChange={(event) => { setFilters((current) => ({ ...current, category_id: event.target.value })); setPagination((current) => ({ ...current, page: 1 })); }}><option value="">All categories</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label><label className="filter-field">Stock status<select value={filters.status} onChange={(event) => { setFilters((current) => ({ ...current, status: event.target.value })); setPagination((current) => ({ ...current, page: 1 })); }}><option value="">Any status</option><option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option></select></label></>}<span className="result-count">Showing {items.length} of {pagination.total}</span></div>
      {error && <div className="inline-error">{error}</div>}
      {success && <div className="form-success" role="status">{success}</div>}
      {loading ? <div className="page-loading"><div className="loader" />Loading {config.title.toLowerCase()}…</div> : items.length ? <><div className="table-scroll"><table className="data-table"><thead><tr>{config.columns.map((column) => <th key={column}>{column}</th>)}<th className="align-right">ACTIONS</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}>{cells(item)}<td><div className="row-actions"><button onClick={() => setModal({ record: item })} title="Edit"><Edit2 size={15} /></button><button onClick={() => setModal({ view: item })} title="View details"><Eye size={15} /></button>{user?.role === 'admin' && <button className="danger-action" onClick={() => remove(item)} title="Delete" disabled={busy}><Trash2 size={15} /></button>}</div></td></tr>)}</tbody></table></div>
        <div className="pagination"><span>Page {pagination.page} of {Math.max(pagination.pages, 1)}</span><div><button disabled={pagination.page <= 1} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))} aria-label="Previous page"><ArrowLeft size={15} /></button><button disabled={pagination.page >= pagination.pages} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))} aria-label="Next page"><ArrowRight size={15} /></button></div></div></> : <EmptyState title={query ? 'No matching records' : `No ${config.title.toLowerCase()} yet`} message={query ? 'Try another search term.' : `Add your first ${config.singular} to get started.`} />}
    </section>
    {modal && (modal.view ? <Modal title={`${config.singular[0].toUpperCase()}${config.singular.slice(1)} details`} onClose={() => setModal(null)} wide={resource === 'products'}>{resource === 'products' && webglOK() && <div className="viewer-3d"><Suspense fallback={<div className="page-loading"><div className="loader" />Loading 3D model…</div>}><ProductViewer3D product={modal.view} dark={theme === 'dark'} /></Suspense><span className="chart-hint">Drag to rotate</span></div>}<div className="detail-list">{Object.entries(modal.view).filter(([key]) => !['id', 'created_at', 'updated_at'].includes(key)).map(([key, value]) => <div key={key}><span>{key.replaceAll('_', ' ')}</span><strong>{key.includes('price') ? money(value) : value ?? '—'}</strong></div>)}</div><div className="modal-actions"><button className="button button-secondary" onClick={() => setModal(null)}>Close</button></div></Modal> : <Modal title={`${modal.record ? 'Edit' : 'Add'} ${config.singular}`} onClose={() => setModal(null)}><RecordForm config={config} record={modal.record} categories={categories} onSubmit={save} onCancel={() => setModal(null)} busy={busy} /></Modal>)}
  </div>;
}
