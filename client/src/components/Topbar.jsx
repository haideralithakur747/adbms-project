import { Bell, LogOut, Menu, Search, UserRound } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';

const titles = {
  '/products': ['Products', 'Manage your products and keep your catalog up to date.'],
  '/categories': ['Categories', 'Organize your products into clear, manageable groups.'],
  '/inventory': ['Inventory', 'Stay on top of stock levels before they run low.'],
  '/sales': ['Sales', 'Track transactions and record a new sale.'],
  '/customers': ['Customers', 'Get to know the people who shop at your store.'],
  '/reports': ['Reports', 'Understand your store’s performance over time.'],
  '/profile': ['Profile', 'Manage your account details and password.'],
};

export default function Topbar({ user, onMenu, onLogout }) {
  const { pathname } = useLocation();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const [title, subtitle] = titles[pathname] || (pathname === '/' ? [greeting, 'Here’s what’s happening at your store today.'] : ['Dukaan360', '']);
  return (
    <header className="topbar">
      <button className="menu-button" onClick={onMenu} aria-label="Open navigation"><Menu size={21} /></button>
      <div className="page-heading"><div className="eyebrow">YOUR STORE <span>·</span> {new Intl.DateTimeFormat('en-PK', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</div><h1>{title}{pathname === '/' && <span className="heading-name">, {user?.name?.split(' ')[0] || 'there'} <span className="wave">✦</span></span>}</h1><p>{subtitle}</p></div>
      <div className="topbar-actions"><Link className="icon-button mobile-search" to="/products" aria-label="Search products"><Search size={18} /></Link><Link className="icon-button notification-button" to="/inventory" aria-label="View inventory alerts"><Bell size={18} /></Link><ThemeToggle /><div className="topbar-divider" /><div className="topbar-user"><div className="avatar avatar-small">{(user?.name || 'A').slice(0, 1).toUpperCase()}</div><span>{user?.name || 'Admin'}</span></div><Link className="icon-button profile-link" to="/profile" aria-label="Edit profile"><UserRound size={18} /></Link><button type="button" className="button button-secondary signout-button" onClick={onLogout}><LogOut size={15} /> Sign out</button></div>
    </header>
  );
}
