import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Boxes, ChartNoAxesCombined, ChevronLeft, ChevronRight, CircleDollarSign,
  LayoutDashboard, LogOut, Package, PanelLeftClose, PanelLeftOpen, Users, Warehouse,
  UserRound,
} from 'lucide-react';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/categories', label: 'Categories', icon: Boxes },
  { to: '/inventory', label: 'Inventory', icon: Warehouse },
  { to: '/sales', label: 'Sales', icon: CircleDollarSign },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

export default function Sidebar({ user, onLogout, open, onClose }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <>
      {open && <button className="mobile-backdrop" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${open ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><span>D</span><i /></div>
          {!collapsed && <div className="brand-copy"><strong>dukaan<span>360</span></strong><small>RETAIL OPERATIONS</small></div>}
          <button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar">
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
        <div className="store-label">{!collapsed && 'WORKSPACE'}</div>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onClose} title={collapsed ? label : undefined}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
              {label === 'Sales' && !collapsed && <ChevronRight className="nav-chevron" size={15} />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {!collapsed && <div className="support-card"><div className="support-dot" /><strong>Your store is growing</strong><p>Keep an eye on stock levels and daily sales.</p><NavLink to="/reports">View reports <ChevronRight size={14} /></NavLink></div>}
          <div className="profile-row">
            <div className="avatar">{(user?.name || 'A').slice(0, 1).toUpperCase()}</div>
            {!collapsed && <div className="profile-text"><strong>{user?.name || 'Store Admin'}</strong><small>{user?.role === 'admin' ? 'Administrator' : 'Staff account'}</small></div>}
            <button onClick={onLogout} title="Sign out" className="logout-button"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
    </>
  );
}
