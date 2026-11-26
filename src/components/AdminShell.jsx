import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Boxes,
  MapPin,
  ClipboardList,
  Truck,
  FileSpreadsheet,
  Settings,
  Menu,
  X,
  Search,
  Bell,
  Mail,
  Calendar,
  Lock,
  ShieldCheck,
  LogOut,
  ExternalLink,
  Activity
} from 'lucide-react';
import { JanaSevaLogo } from '@janaseva/ui';
import { useAuth } from '../context/AuthContext';

const ADMIN_NAV_GROUPS = [
  {
    title: 'GOVERNANCE',
    items: [
      { name: 'Dashboard', to: '/admin/overview', icon: LayoutDashboard },
      { name: 'Users', to: '/admin/users', icon: Users },
      { name: 'Resources', to: '/admin/inventory', icon: Boxes },
      { name: 'JanaSeva Points', to: '/admin/hubs', icon: MapPin }
    ]
  },
  {
    title: 'OPERATIONS',
    items: [
      { name: 'Requests', to: '/admin/approvals', icon: ClipboardList },
      { name: 'Distribution', to: '/admin/dispatches', icon: Truck }
    ]
  },
  {
    title: 'INTELLIGENCE & SYSTEM',
    items: [
      { name: 'Reports', to: '/admin/reports', icon: FileSpreadsheet },
      { name: 'Settings', to: '/admin/settings', icon: Settings }
    ]
  }
];

export function AdminShell() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/admin/inventory?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const todayDateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AD';

  return (
    <div className="admin-layout admin-dashboard-layout">
      {/* 1. StarAdmin Inspired Executive Sidebar */}
      <aside
        className={`admin-sidebar ${mobileOpen ? 'open' : ''}`}
        aria-label="Administrative Navigation"
      >
        {/* Brand Header */}
        <div className="admin-sidebar-header">
          <NavLink to="/admin/overview" style={{ textDecoration: 'none' }} aria-label="JanaSeva Admin Overview">
            <JanaSevaLogo size={32} showTagline={true} />
          </NavLink>
        </div>

        {/* Console Status Badge */}
        <div className="admin-badge-container">
          <div className="admin-panel-badge">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>Admin Governance Console</span>
          </div>
        </div>

        {/* Grouped Navigation Items */}
        <nav className="admin-sidebar-nav" aria-label="Admin Navigation Menu">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.title} className="admin-nav-group">
              <div className="admin-nav-group-title">{group.title}</div>
              <div className="admin-nav-group-items">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
                    >
                      <span className="admin-nav-icon-wrap">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <span className="admin-nav-label">{item.name}</span>
                      {item.badge && (
                        <span className="admin-nav-badge">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="admin-sidebar-footer">
          <div className="admin-dual-auth-row">
            <span className="admin-dual-auth-label">Dual-Auth Security</span>
            <span className="admin-dual-auth-status">
              <Lock size={12} /> Active
            </span>
          </div>

          <button
            onClick={() => {
              localStorage.removeItem('janaseva_admin');
              navigate('/login');
            }}
            className="admin-signout-btn"
            aria-label="Sign out of admin console"
          >
            <LogOut size={14} />
            <span>Sign Out Console</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="admin-mobile-backdrop"
          aria-hidden="true"
        />
      )}

      {/* 2. Main Executive Content Wrapper */}
      <div className="admin-main-wrap">
        {/* Top Executive Header */}
        <header className="admin-topbar-header">
          {/* Left: Mobile Toggle & Global Admin Search */}
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-mobile-toggle"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle admin navigation"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            {/* Global Admin Search Bar */}
            <form onSubmit={handleSearchSubmit} className="admin-search-form">
              <span className="admin-search-icon">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Search users, resources, points, audit records..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="admin-search-input"
              />
            </form>
          </div>

          {/* Right: Date Widget, System Health, Notifications & Admin Profile */}
          <div className="admin-topbar-right">
            {/* Live System Health Badge */}
            <div className="admin-system-health-pill">
              <span className="admin-health-dot" />
              <span>System Optimal</span>
            </div>

            {/* Date Widget */}
            <div className="admin-date-widget">
              <Calendar size={13} color="var(--color-primary)" />
              <span>{todayDateStr}</span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              className="admin-icon-btn"
              title="Audit Notifications"
              aria-label="View notifications"
            >
              <Bell size={17} />
              <span className="admin-icon-ping-dot" />
            </button>

            {/* Public Site Link */}
            <NavLink
              to="/"
              className="admin-public-link"
              title="Switch to public site"
            >
              <span>Public Site</span>
              <ExternalLink size={12} />
            </NavLink>

            {/* Admin Profile Pill */}
            <div className="admin-profile-pill">
              <div className="admin-avatar">
                {initials}
              </div>
              <div className="admin-user-text">
                <div className="admin-user-name">
                  {user?.name || 'Administrator'}
                </div>
                <div className="admin-user-role">
                  {user?.role === 'super_admin' ? 'Super Administrator' : 'Platform Admin'}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="admin-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminShell;
