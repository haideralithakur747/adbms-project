import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, CircleDollarSign, Edit2, Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { api, dateTime, money } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';

export default function Sales({ user }) {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [saleDetail, setSaleDetail] = useState(null);
  const [editingSale, setEditingSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [productResult, customerResult, salesResult] = await Promise.all([
        api('/products?limit=100'),
        api('/customers?limit=100'),
        api('/sales'),
      ]);
      setProducts(productResult.items);
      setCustomers(customerResult.items);
      setSales(salesResult);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load().catch((requestError) => setError(requestError.message)); }, []);

  const filtered = useMemo(() => products.filter((product) => `${product.name} ${product.sku}`.toLowerCase().includes(search.toLowerCase())), [products, search]);
  const total = cart.reduce((sum, item) => sum + item.quantity * Number(item.selling_price), 0);
  const availableQuantity = (product) => Number(product.quantity) + (editingSale?.items
    .filter((item) => Number(item.product_id) === Number(product.id))
    .reduce((sum, item) => sum + Number(item.quantity), 0) || 0);
  function addProduct(product) {
    if (availableQuantity(product) < 1) return;
    setCart((current) => {
      const exists = current.find((item) => item.id === product.id);
      if (exists) return current.map((item) => item.id === product.id ? { ...item, quantity: Math.min(item.quantity + 1, availableQuantity(product)) } : item);
      return [...current, { ...product, quantity: 1 }];
    });
    setError('');
  }
  function setQuantity(productId, quantity) {
    const product = products.find((entry) => entry.id === productId);
    if (Number(quantity) > availableQuantity(product)) { setError(`Only ${availableQuantity(product)} units of ${product.name} are available for this sale.`); return; }
    if (Number(quantity) <= 0) { setCart((current) => current.filter((item) => item.id !== productId)); return; }
    setError('');
    setCart((current) => current.map((item) => item.id === productId ? { ...item, quantity: Number(quantity) } : item));
  }
  async function checkout() {
    setBusy(true); setError('');
    const wasEditing = Boolean(editingSale);
    try {
      const result = await api(editingSale ? `/sales/${editingSale.id}` : '/sales', {
        method: editingSale ? 'PUT' : 'POST',
        body: { customerId: customerId || null, items: cart.map((item) => ({ productId: item.id, quantity: item.quantity })) },
      });
      setReceipt({ ...result, wasEditing }); setCart([]); setCustomerId(''); await load();
      setEditingSale(null);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function editSale(saleId) {
    setError('');
    try {
      const detail = await api(`/sales/${saleId}`);
      setEditingSale(detail);
      setCustomerId(detail.customer_id ? String(detail.customer_id) : '');
      setCart(detail.items.map((item) => {
        const product = products.find((entry) => Number(entry.id) === Number(item.product_id));
        return { ...product, id: item.product_id, name: item.name, sku: item.sku, selling_price: item.unit_price, quantity: Number(item.quantity) };
      }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (requestError) { setError(requestError.message); }
  }

  async function removeSale(sale) {
    if (!window.confirm(`Delete sale #${String(sale.id).padStart(5, '0')}? Its items will be returned to stock.`)) return;
    setError('');
    setSuccess('');
    try {
      await api(`/sales/${sale.id}`, { method: 'DELETE' });
      setSuccess(`Sale #${String(sale.id).padStart(5, '0')} was deleted and its stock restored.`);
      await load();
    } catch (requestError) { setError(requestError.message); }
  }

  function cancelEdit() {
    setEditingSale(null);
    setCart([]);
    setCustomerId('');
  }

  return <div className="page-stack">
    <div className="sales-workspace">
      <section className="surface product-picker"><div className="section-heading"><div><div className="section-eyebrow">{editingSale ? `EDIT TRANSACTION #${String(editingSale.id).padStart(5, '0')}` : 'NEW TRANSACTION'}</div><h2>Select products</h2></div><span className="count-pill">{products.length} products</span></div><div className="search-box sales-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a product by name or SKU…" /></div><div className="picker-grid">{filtered.map((product) => <button className={`picker-product ${availableQuantity(product) < 1 ? 'picker-disabled' : ''}`} key={product.id} onClick={() => addProduct(product)} disabled={availableQuantity(product) < 1}><span className="product-thumb">{product.name.slice(0, 1)}</span><strong>{product.name}</strong><span className="sku-text">{product.sku}</span><div><b>{money(product.selling_price)}</b><small>{availableQuantity(product)} in stock</small></div><span className="picker-add"><Plus size={15} /></span></button>)}</div>{!products.length && <EmptyState title="No products available" message="Add products and stock before recording sales." />}</section>
      <section className="surface cart-card"><div className="section-heading"><div><div className="section-eyebrow">CURRENT SALE</div><h2>{editingSale ? 'Edit sale details' : 'Sale details'}</h2></div><span className="cart-count">{cart.length} items</span></div><label className="form-field customer-select">Customer <span className="optional-label">· optional</span><select value={customerId} onChange={(event) => setCustomerId(event.target.value)}><option value="">Walk-in customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}</select></label>
        <div className="cart-items">{cart.length ? cart.map((item) => <div className="cart-item" key={item.id}><div className="cart-product-icon">{item.name.slice(0, 1)}</div><div className="cart-product-name"><strong>{item.name}</strong><span>{money(item.selling_price)} each</span></div><div className="quantity-control"><button onClick={() => setQuantity(item.id, item.quantity - 1)} aria-label="Decrease quantity"><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => setQuantity(item.id, item.quantity + 1)} aria-label="Increase quantity"><Plus size={13} /></button></div><strong className="cart-line-total">{money(item.quantity * item.selling_price)}</strong><button className="cart-remove" onClick={() => setCart((current) => current.filter((entry) => entry.id !== item.id))} aria-label="Remove item"><Trash2 size={15} /></button></div>) : <div className="cart-empty"><div><ShoppingBag size={21} /></div><strong>Your sale is empty</strong><span>Choose products to add them to this sale.</span></div>}</div>
        <div className="cart-summary"><div><span>Subtotal</span><strong>{money(total)}</strong></div><div className="cart-grand-total"><span>Total due</span><strong>{money(total)}</strong></div><button className="button button-primary checkout-button" disabled={!cart.length || busy} onClick={checkout}>{busy ? 'Saving sale…' : editingSale ? 'Save sale changes' : 'Complete sale'}{!busy && <ArrowRight size={17} />}</button>{editingSale && <button className="button button-secondary checkout-button" disabled={busy} onClick={cancelEdit}>Cancel editing</button>}<div className="checkout-note">Stock is updated automatically when a sale is completed.</div></div>
      </section>
    </div>
    {error && <div className="inline-error">{error}</div>}
    <section className="surface list-surface"><div className="section-heading sales-history-heading"><div><div className="section-eyebrow">TRANSACTION LOG</div><h2>Recent sales</h2></div><span className="result-count">Latest 100 transactions</span></div>{success && <div className="form-success" role="status">{success}</div>}{loading ? <div className="page-loading"><div className="loader" />Loading sales…</div> : sales.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>TRANSACTION</th><th>CUSTOMER</th><th>CASHIER</th><th>ITEMS</th><th>DATE</th><th className="align-right">TOTAL</th><th className="align-right">ACTIONS</th></tr></thead><tbody>{sales.map((sale) => { const canManage = user?.role === 'admin' || Number(sale.user_id) === Number(user?.id); return <tr key={sale.id} onClick={() => api(`/sales/${sale.id}`).then(setSaleDetail).catch((requestError) => setError(requestError.message))} className="clickable-row"><td><span className="sale-ref">#{String(sale.id).padStart(5, '0')}</span></td><td>{sale.customer_name}</td><td>{sale.cashier_name}</td><td>{sale.item_count}</td><td className="muted-cell">{dateTime(sale.date)}</td><td className="align-right amount-cell">{money(sale.total)}</td><td><div className="row-actions">{canManage && <><button title="Edit sale" onClick={(event) => { event.stopPropagation(); editSale(sale.id); }}><Edit2 size={15} /></button><button className="danger-action" title="Delete sale" onClick={(event) => { event.stopPropagation(); removeSale(sale); }}><Trash2 size={15} /></button></>}</div></td></tr>; })}</tbody></table></div> : <EmptyState title="No transactions yet" message="Completed sales will be listed here." />}</section>
    {receipt && <Modal title={receipt.wasEditing ? 'Sale updated' : 'Sale completed'} onClose={() => setReceipt(null)}><div className="success-receipt"><div className="success-icon"><Check size={23} /></div><h3>{receipt.wasEditing ? 'Sale saved' : 'That’s a sale!'}</h3><p>Transaction #{String(receipt.id).padStart(5, '0')} {receipt.wasEditing ? 'has been updated.' : 'has been recorded.'}</p><div className="receipt-total"><span>Total amount</span><strong>{money(receipt.total)}</strong></div></div><div className="modal-actions"><button className="button button-primary" onClick={() => setReceipt(null)}>Done</button></div></Modal>}
    {saleDetail && <Modal title={`Sale #${String(saleDetail.id).padStart(5, '0')}`} onClose={() => setSaleDetail(null)}><div className="sale-detail-meta"><span>{saleDetail.customer_name}</span><span>{dateTime(saleDetail.date)}</span></div><div className="sale-detail-items">{saleDetail.items.map((item, index) => <div key={`${item.sku}-${index}`}><div><strong>{item.name}</strong><small>{item.quantity} × {money(item.unit_price)}</small></div><strong>{money(item.subtotal)}</strong></div>)}</div><div className="sale-detail-total"><span>Total</span><strong>{money(saleDetail.total)}</strong></div></Modal>}
  </div>;
}
