import React, { useState, useEffect, useRef } from 'react';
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
  Activity,
  CheckCircle2,
  Clock,
  RotateCw
} from 'lucide-react';
import { JanaSevaLogo } from '@janaseva/ui';
import { useAuth } from '../context/AuthContext';
import volunteerService from '../services/volunteerService';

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
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const notifRef = useRef(null);
  const navigate = useNavigate();

  const loadNotifications = async () => {
    try {
      setLoadingNotifs(true);
      const notifs = await volunteerService.getNotifications();
      if (Array.isArray(notifs)) {
        setNotifications(notifs);
        const unread = notifs.filter((n) => !n.isRead).length;
        setUnreadCount(unread);
      }
    } catch (e) {
      // silent
    } finally {
      setLoadingNotifs(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      const unreadList = notifications.filter((n) => !n.isRead);
      for (const n of unreadList) {
        await volunteerService.markNotificationRead(n.notificationId || n._id || n.id);
      }
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (e) {
      // silent
    }
  };

  const handleItemClick = async (notif) => {
    if (!notif.isRead) {
      await volunteerService.markNotificationRead(notif.notificationId || notif._id || notif.id);
      setNotifications((prev) =>
        prev.map((n) =>
          n.notificationId === notif.notificationId || n._id === notif._id ? { ...n, isRead: true } : n
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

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

            {/* Notification Bell with Interactive Dropdown */}
            <div style={{ position: 'relative' }} ref={notifRef}>
              <button
                type="button"
                className="admin-icon-btn"
                title="Audit & System Notifications"
                aria-label="View notifications"
                onClick={() => {
                  setNotifsOpen((prev) => !prev);
                  if (!notifsOpen) loadNotifications();
                }}
                style={{
                  cursor: 'pointer',
                  backgroundColor: notifsOpen ? '#E2EDE6' : undefined,
                  borderColor: notifsOpen ? '#214B3D' : undefined
                }}
              >
                <Bell size={17} />
                {unreadCount > 0 && <span className="admin-icon-ping-dot" />}
              </button>

              {/* Notification Popover Dropdown */}
              {notifsOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 10px)',
                    right: 0,
                    width: '360px',
                    maxWidth: '90vw',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '16px',
                    border: '1px solid #E1E7E2',
                    boxShadow: '0 12px 30px -4px rgba(0, 0, 0, 0.12), 0 4px 10px -2px rgba(0, 0, 0, 0.05)',
                    zIndex: 1050,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    animation: 'fadeIn 0.15s ease-out'
                  }}
                >
                  {/* Dropdown Header */}
                  <div
                    style={{
                      padding: '14px 18px',
                      borderBottom: '1px solid #E1E7E2',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: '#FAFCFA'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: '#26372F' }}>Notifications</span>
                      {unreadCount > 0 && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '9999px',
                            backgroundColor: '#214B3D',
                            color: '#FFFFFF'
                          }}
                        >
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#214B3D',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  {/* Dropdown Body */}
                  <div
                    style={{
                      maxHeight: '340px',
                      overflowY: 'auto',
                      padding: '8px 0'
                    }}
                  >
                    {loadingNotifs ? (
                      <div style={{ padding: '28px', textAlign: 'center', color: '#68766E', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                        <RotateCw size={14} style={{ animation: 'spin 1s linear infinite' }} />
                        <span>Loading alerts...</span>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div style={{ padding: '32px 20px', textAlign: 'center' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#F3F6F2', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px', color: '#68766E' }}>
                          <CheckCircle2 size={20} color="#2F6B48" />
                        </div>
                        <div style={{ fontSize: '14px', fontWeight: 600, color: '#26372F' }}>All Caught Up</div>
                        <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>
                          No pending audit or system notifications.
                        </div>
                      </div>
                    ) : (
                      notifications.map((notif, idx) => {
                        const isUnread = !notif.isRead;
                        return (
                          <div
                            key={notif.notificationId || notif._id || idx}
                            onClick={() => handleItemClick(notif)}
                            style={{
                              padding: '12px 18px',
                              borderBottom: idx === notifications.length - 1 ? 'none' : '1px solid #F3F6F2',
                              backgroundColor: isUnread ? '#F6FAF7' : '#FFFFFF',
                              cursor: 'pointer',
                              display: 'flex',
                              gap: '12px',
                              alignItems: 'flex-start',
                              transition: 'background-color 0.12s ease'
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = isUnread ? '#EDF5EF' : '#F8FAFC')}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = isUnread ? '#F6FAF7' : '#FFFFFF')}
                          >
                            <div
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                backgroundColor: isUnread ? '#214B3D' : 'transparent',
                                marginTop: '6px',
                                flexShrink: 0
                              }}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '13px', fontWeight: isUnread ? 700 : 500, color: '#26372F', lineHeight: 1.4 }}>
                                {notif.title || notif.message || 'System Notification'}
                              </div>
                              {notif.body && (
                                <div style={{ fontSize: '12px', color: '#68766E', marginTop: '3px', lineHeight: 1.4 }}>
                                  {notif.body}
                                </div>
                              )}
                              <div style={{ fontSize: '11px', color: '#88988E', marginTop: '5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Clock size={11} />
                                <span>{new Date(notif.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Dropdown Footer */}
                  <div
                    style={{
                      padding: '10px 18px',
                      borderTop: '1px solid #E1E7E2',
                      textAlign: 'center',
                      backgroundColor: '#FAFCFA'
                    }}
                  >
                    <button
                      onClick={() => {
                        setNotifsOpen(false);
                        navigate('/admin/overview');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#214B3D',
                        cursor: 'pointer'
                      }}
                    >
                      View Live Operational Ledger →
                    </button>
                  </div>
                </div>
              )}
            </div>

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
