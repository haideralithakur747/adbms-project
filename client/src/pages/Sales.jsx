import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, CircleDollarSign, Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { api, dateTime, money } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';

export default function Sales() {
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

  async function load() {
    const [productResult, customerResult, salesResult] = await Promise.all([
      api('/products?limit=100'),
      api('/customers?limit=100'),
      api('/sales'),
    ]);
    setProducts(productResult.items);
    setCustomers(customerResult.items);
    setSales(salesResult);
  }
  useEffect(() => { load().catch((requestError) => setError(requestError.message)); }, []);

  const filtered = useMemo(() => products.filter((product) => `${product.name} ${product.sku}`.toLowerCase().includes(search.toLowerCase())), [products, search]);
  const total = cart.reduce((sum, item) => sum + item.quantity * Number(item.selling_price), 0);
  function addProduct(product) {
    if (Number(product.quantity) < 1) return;
    setCart((current) => {
      const exists = current.find((item) => item.id === product.id);
      if (exists) return current.map((item) => item.id === product.id ? { ...item, quantity: Math.min(item.quantity + 1, Number(product.quantity)) } : item);
      return [...current, { ...product, quantity: 1 }];
    });
    setError('');
  }
  function setQuantity(productId, quantity) {
    const product = products.find((entry) => entry.id === productId);
    if (Number(quantity) > Number(product.quantity)) { setError(`Only ${product.quantity} units of ${product.name} are in stock.`); return; }
    if (Number(quantity) <= 0) { setCart((current) => current.filter((item) => item.id !== productId)); return; }
    setError('');
    setCart((current) => current.map((item) => item.id === productId ? { ...item, quantity: Number(quantity) } : item));
  }
  async function checkout() {
    setBusy(true); setError('');
    try {
      const result = await api('/sales', { method: 'POST', body: { customerId: customerId || null, items: cart.map((item) => ({ productId: item.id, quantity: item.quantity })) } });
      setReceipt(result); setCart([]); setCustomerId(''); await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  return <div className="page-stack">
    <div className="sales-workspace">
      <section className="surface product-picker"><div className="section-heading"><div><div className="section-eyebrow">NEW TRANSACTION</div><h2>Select products</h2></div><span className="count-pill">{products.length} products</span></div><div className="search-box sales-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a product by name or SKU…" /></div><div className="picker-grid">{filtered.map((product) => <button className={`picker-product ${Number(product.quantity) < 1 ? 'picker-disabled' : ''}`} key={product.id} onClick={() => addProduct(product)} disabled={Number(product.quantity) < 1}><span className="product-thumb">{product.name.slice(0, 1)}</span><strong>{product.name}</strong><span className="sku-text">{product.sku}</span><div><b>{money(product.selling_price)}</b><small>{product.quantity} in stock</small></div><span className="picker-add"><Plus size={15} /></span></button>)}</div>{!products.length && <EmptyState title="No products available" message="Add products and stock before recording sales." />}</section>
      <section className="surface cart-card"><div className="section-heading"><div><div className="section-eyebrow">CURRENT SALE</div><h2>Sale details</h2></div><span className="cart-count">{cart.length} items</span></div><label className="form-field customer-select">Customer <span className="optional-label">· optional</span><select value={customerId} onChange={(event) => setCustomerId(event.target.value)}><option value="">Walk-in customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}</select></label>
        <div className="cart-items">{cart.length ? cart.map((item) => <div className="cart-item" key={item.id}><div className="cart-product-icon">{item.name.slice(0, 1)}</div><div className="cart-product-name"><strong>{item.name}</strong><span>{money(item.selling_price)} each</span></div><div className="quantity-control"><button onClick={() => setQuantity(item.id, item.quantity - 1)} aria-label="Decrease quantity"><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => setQuantity(item.id, item.quantity + 1)} aria-label="Increase quantity"><Plus size={13} /></button></div><strong className="cart-line-total">{money(item.quantity * item.selling_price)}</strong><button className="cart-remove" onClick={() => setCart((current) => current.filter((entry) => entry.id !== item.id))} aria-label="Remove item"><Trash2 size={15} /></button></div>) : <div className="cart-empty"><div><ShoppingBag size={21} /></div><strong>Your sale is empty</strong><span>Choose products to add them to this sale.</span></div>}</div>
        <div className="cart-summary"><div><span>Subtotal</span><strong>{money(total)}</strong></div><div className="cart-grand-total"><span>Total due</span><strong>{money(total)}</strong></div><button className="button button-primary checkout-button" disabled={!cart.length || busy} onClick={checkout}>{busy ? 'Processing sale…' : 'Complete sale'}{!busy && <ArrowRight size={17} />}</button><div className="checkout-note">Stock is updated automatically when a sale is completed.</div></div>
      </section>
    </div>
    {error && <div className="inline-error">{error}</div>}
    <section className="surface list-surface"><div className="section-heading sales-history-heading"><div><div className="section-eyebrow">TRANSACTION LOG</div><h2>Recent sales</h2></div><span className="result-count">Latest 100 transactions</span></div>{sales.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>TRANSACTION</th><th>CUSTOMER</th><th>CASHIER</th><th>ITEMS</th><th>DATE</th><th className="align-right">TOTAL</th></tr></thead><tbody>{sales.map((sale) => <tr key={sale.id} onClick={() => api(`/sales/${sale.id}`).then(setSaleDetail).catch((requestError) => setError(requestError.message))} className="clickable-row"><td><span className="sale-ref">#{String(sale.id).padStart(5, '0')}</span></td><td>{sale.customer_name}</td><td>{sale.cashier_name}</td><td>{sale.item_count}</td><td className="muted-cell">{dateTime(sale.date)}</td><td className="align-right amount-cell">{money(sale.total)}</td></tr>)}</tbody></table></div> : <EmptyState title="No transactions yet" message="Completed sales will be listed here." />}</section>
    {receipt && <Modal title="Sale completed" onClose={() => setReceipt(null)}><div className="success-receipt"><div className="success-icon"><Check size={23} /></div><h3>That’s a sale!</h3><p>Transaction #{String(receipt.id).padStart(5, '0')} has been recorded.</p><div className="receipt-total"><span>Total collected</span><strong>{money(receipt.total)}</strong></div></div><div className="modal-actions"><button className="button button-primary" onClick={() => setReceipt(null)}>Done</button></div></Modal>}
    {saleDetail && <Modal title={`Sale #${String(saleDetail.id).padStart(5, '0')}`} onClose={() => setSaleDetail(null)}><div className="sale-detail-meta"><span>{saleDetail.customer_name}</span><span>{dateTime(saleDetail.date)}</span></div><div className="sale-detail-items">{saleDetail.items.map((item, index) => <div key={`${item.sku}-${index}`}><div><strong>{item.name}</strong><small>{item.quantity} × {money(item.unit_price)}</small></div><strong>{money(item.subtotal)}</strong></div>)}</div><div className="sale-detail-total"><span>Total</span><strong>{money(saleDetail.total)}</strong></div></Modal>}
  </div>;
}
