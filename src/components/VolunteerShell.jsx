import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import volunteerService from '../services/volunteerService';
import OnboardingModal from './OnboardingModal';
import { JanaSevaLogo } from '@janaseva/ui';
import {
  LayoutDashboard,
  Compass,
  HeartHandshake,
  MapPin,
  ListOrdered,
  Award,
  Gift,
  Bell,
  Clock,
  User,
  Search,
  Menu,
  X,
  LogOut,
  HelpCircle,
  Calendar,
  Sparkles
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: 'MAIN MENU',
    items: [
      { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { path: '/explore', label: 'Explore Resources', icon: Compass },
      { path: '/points', label: 'JanaSeva Points', icon: MapPin }
    ]
  },
  {
    title: 'VOLUNTEER ACTIONS',
    items: [
      { path: '/reservations', label: 'My Reservations', icon: Clock },
      { path: '/distributions', label: 'Distributions', icon: Gift },
      { path: '/contribute', label: 'Contribute', icon: HeartHandshake }
    ]
  },
  {
    title: 'COMMUNITY & IMPACT',
    items: [
      { path: '/activities', label: 'My Activity', icon: ListOrdered },
      { path: '/impact', label: 'Impact & Rewards', icon: Award },
      { path: '/notifications', label: 'Notifications', icon: Bell },
      { path: '/profile', label: 'Profile', icon: User }
    ]
  }
];

export function VolunteerShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadNotifications() {
      try {
        const notifs = await volunteerService.getNotifications();
        if (isMounted && Array.isArray(notifs)) {
          const unread = notifs.filter((n) => !n.isRead).length;
          setUnreadCount(unread);
        }
      } catch (e) {
        // silent
      }
    }
    loadNotifications();
    window.addEventListener('janaseva:notifications_updated', loadNotifications);

    let unsubscribeNotifs = null;
    let unsubscribeInv = null;
    let unsubscribeRes = null;
    import('../services/socket').then(({ subscribeToNotifications, subscribeToInventory, subscribeToReservationUpdates }) => {
      if (!isMounted) return;
      unsubscribeNotifs = subscribeToNotifications((notif) => {
        if (!isMounted) return;
        setUnreadCount((prev) => prev + 1);
        window.dispatchEvent(new CustomEvent('janaseva:notification', { detail: notif }));
      });
      unsubscribeInv = subscribeToInventory((inv) => {
        if (!isMounted) return;
        window.dispatchEvent(new CustomEvent('janaseva:inventory_updated', { detail: inv }));
      });
      unsubscribeRes = subscribeToReservationUpdates((resUpdate) => {
        if (!isMounted) return;
        window.dispatchEvent(new CustomEvent('janaseva:reservation_updated', { detail: resUpdate }));
      });
    }).catch(() => {});

    return () => {
      isMounted = false;
      window.removeEventListener('janaseva:notifications_updated', loadNotifications);
      if (unsubscribeNotifs) unsubscribeNotifs();
      if (unsubscribeInv) unsubscribeInv();
      if (unsubscribeRes) unsubscribeRes();
    };
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (e) {
      navigate('/login');
    }
  };

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/explore?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'VO';

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  return (
    <div className="app-layout volunteer-dashboard-layout">
      {/* 1. Desktop Persistent Left Sidebar (H-care inspired) */}
      <aside
        className={`sidebar volunteer-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}
        aria-label="Volunteer Navigation"
      >
        {/* Brand Header */}
        <div className="sidebar-header volunteer-sidebar-header">
          <NavLink to="/dashboard" style={{ textDecoration: 'none' }} aria-label="JanaSeva Volunteer Dashboard">
            <JanaSevaLogo size={32} showTagline={true} />
          </NavLink>
        </div>

        {/* Volunteer Portal Subtitle Pill */}
        <div className="volunteer-sidebar-badge-wrap">
          <div className="volunteer-sidebar-badge">
            <span className="volunteer-sidebar-badge-dot" />
            <span>Volunteer Portal</span>
          </div>
        </div>

        {/* Grouped Sidebar Nav Links */}
        <nav className="sidebar-nav volunteer-sidebar-nav" aria-label="Volunteer Portal Menu">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="volunteer-nav-group">
              <div className="volunteer-nav-group-title">{group.title}</div>
              <div className="volunteer-nav-group-items">
                {group.items.map(({ path, label, icon: Icon }) => {
                  const isActive = location.pathname === path;
                  const hasNotificationBadge = path === '/notifications' && unreadCount > 0;
                  return (
                    <NavLink
                      key={`${path}-${label}`}
                      to={path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`nav-link volunteer-nav-link ${isActive ? 'active' : ''}`}
                    >
                      <span className="volunteer-nav-icon-box">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <span className="volunteer-nav-label">{label}</span>
                      {hasNotificationBadge && (
                        <span className="nav-link-badge volunteer-nav-badge">
                          {unreadCount}
                        </span>
                      )}
                      {isActive && <span className="volunteer-active-pill" />}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: Community Motto & Profile Card */}
        <div className="sidebar-footer volunteer-sidebar-footer">
          <div className="sidebar-motto-box volunteer-motto-box">
            <div className="sidebar-motto-icon volunteer-motto-icon" aria-hidden="true">
              <Sparkles size={16} />
            </div>
            <div className="volunteer-motto-text">
              <div className="sidebar-motto-title">Small actions.</div>
              <div className="sidebar-motto-sub">Big community impact.</div>
            </div>
          </div>

          <div className="sidebar-user-row volunteer-user-row">
            <div className="volunteer-user-info-wrap">
              <div className="sidebar-avatar volunteer-avatar">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user?.name || 'Avatar'} />
                ) : (
                  initials
                )}
              </div>
              <div className="volunteer-user-meta">
                <div className="sidebar-user-name volunteer-user-name">{user?.name || 'Community Volunteer'}</div>
                <div className="sidebar-user-code volunteer-user-code">{user?.volunteerId || 'Verified Volunteer'}</div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="sidebar-logout-btn volunteer-logout-btn"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="volunteer-mobile-backdrop"
          aria-hidden="true"
        />
      )}

      {/* 2. Main Content Wrapper */}
      <div className="main-wrapper volunteer-main-wrapper">
        {/* Topbar Header (H-care inspired) */}
        <header className="volunteer-topbar-header">
          {/* Left: Mobile Toggle & Global Search */}
          <div className="topbar-left volunteer-topbar-left">
            <button
              type="button"
              className="mobile-nav-toggle volunteer-mobile-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            {/* Global Search Bar */}
            <form onSubmit={handleGlobalSearch} className="topbar-search-form volunteer-search-form">
              <span className="topbar-search-icon">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Search resources, hub points, activities..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="topbar-search-input volunteer-search-input"
              />
            </form>
          </div>

          {/* Right: Date Widget, Tour Guide, Notifications & Profile Badge */}
          <div className="topbar-actions volunteer-topbar-actions">
            {/* Live Date Widget */}
            <div className="volunteer-date-pill">
              <Calendar size={13} color="var(--color-primary)" />
              <span>{todayStr}</span>
            </div>

            {/* Guide Tour button */}
            <button
              type="button"
              className="volunteer-tour-btn"
              onClick={() => setShowOnboarding(true)}
              title="View JanaSeva Welcome Tour"
            >
              <HelpCircle size={14} color="var(--color-primary)" />
              <span className="volunteer-tour-text">Tour Guide</span>
            </button>

            {/* Notification Bell with Badge */}
            <NavLink
              to="/notifications"
              className="topbar-notif-btn volunteer-notif-btn"
              aria-label="View notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && <span className="topbar-notif-dot" />}
            </NavLink>

            {/* User Profile Pill */}
            <NavLink
              to="/profile"
              className="topbar-user-pill volunteer-profile-pill"
              aria-label="View user profile"
            >
              <div className="topbar-user-avatar volunteer-profile-avatar">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user?.name || 'Avatar'} />
                ) : (
                  initials
                )}
              </div>
              <div className="topbar-user-text volunteer-profile-text">
                <div className="topbar-user-name">
                  {user?.name || 'Volunteer'}
                </div>
                <div className="topbar-user-role">
                  {user?.role === 'admin' ? 'Administrator' : 'Community Volunteer'}
                </div>
              </div>
            </NavLink>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="volunteer-main-content">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav volunteer-mobile-bottom-nav" aria-label="Mobile Navigation">
        <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'active' : '')}>
          <LayoutDashboard size={18} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/explore" className={({ isActive }) => (isActive ? 'active' : '')}>
          <Compass size={18} />
          <span>Explore</span>
        </NavLink>
        <NavLink to="/contribute" className={({ isActive }) => (isActive ? 'active' : '')}>
          <HeartHandshake size={18} />
          <span>Donate</span>
        </NavLink>
        <NavLink to="/points" className={({ isActive }) => (isActive ? 'active' : '')}>
          <MapPin size={18} />
          <span>Hubs</span>
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => (isActive ? 'active' : '')}>
          <User size={18} />
          <span>Profile</span>
        </NavLink>
      </nav>

      {/* Onboarding Tour Modal */}
      <OnboardingModal isOpen={showOnboarding} onClose={() => setShowOnboarding(false)} />
    </div>
  );
}

export default VolunteerShell;
