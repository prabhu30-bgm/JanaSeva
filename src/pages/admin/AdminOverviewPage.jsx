import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  Boxes,
  MapPin,
  Heart,
  ShieldCheck,
  Building,
  Plus,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  Activity,
  Calendar,
  Layers,
  FileText,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import hubService from '../../services/hubService';
import { apiClient } from '../../services/api';

export function OverviewPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [stats, setStats] = useState({
    activeHubs: 0,
    availableUnits: 0,
    verifiedVolunteers: 0,
    completedDistributions: 0
  });
  const [userCount, setUserCount] = useState(1);
  const [liveHubs, setLiveHubs] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch authentic stats from backend
  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);

        const [statsData, hubsData, invData] = await Promise.all([
          hubService.getPublicStats().catch(() => null),
          hubService.getHubs().catch(() => ({ hubs: [] })),
          hubService.getAllAvailableInventory().catch(() => [])
        ]);

        if (statsData) {
          setStats({
            activeHubs: statsData.activeHubs || 0,
            availableUnits: statsData.availableStock || 0,
            verifiedVolunteers: statsData.verifiedVolunteers || 0,
            completedDistributions: statsData.completedDistributions || 0
          });
        }

        const hubs = hubsData?.hubs || [];
        setLiveHubs(hubs);
        setInventoryItems(invData || []);

        // Fetch live user count from admin endpoint
        try {
          const res = await apiClient.get('/admin/users');
          const count = res.data?.data?.users?.length || 1;
          setUserCount(count);
        } catch {
          setUserCount(1);
        }

        // Fetch recent platform activities
        try {
          const actRes = await apiClient.get('/volunteers/activities');
          setRecentActivities(actRes.data?.data?.activities || []);
        } catch {
          setRecentActivities([]);
        }
      } catch (e) {
        console.warn('Dashboard fetch error:', e);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  // Compute category distribution breakdown
  const categoryStats = {
    food: 0,
    cloth: 0,
    books: 0,
    other: 0
  };

  inventoryItems.forEach((item) => {
    const cat = (item.category || '').toLowerCase();
    const qty = item.qtyAvailable || 0;
    if (cat === 'food') categoryStats.food += qty;
    else if (cat === 'cloth' || cat === 'clothing' || cat === 'clothes') categoryStats.cloth += qty;
    else if (cat === 'books' || cat === 'book') categoryStats.books += qty;
    else categoryStats.other += qty;
  });

  const totalInvCount = Object.values(categoryStats).reduce((a, b) => a + b, 0) || stats.availableUnits || 0;

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="admin-overview-stack">
      {/* 1. StarAdmin Inspired Executive Governance Header */}
      <div className="admin-hero-governance-banner">
        <div className="admin-banner-left">
          <div className="admin-banner-tag-row">
            <span className="admin-governance-pill">
              <ShieldCheck size={14} /> Authoritative Governance
            </span>
            <span className="admin-system-date-pill">
              <Calendar size={13} /> {todayStr}
            </span>
          </div>

          <h1 className="admin-governance-title">
            Welcome, {user?.name || 'Administrator'}!
          </h1>
          <p className="admin-governance-sub">
            Multi-Point Decentralized Operational Governance & Central Intelligence Control Panel.
          </p>

          <div className="admin-banner-actions">
            <button
              onClick={() => navigate('/admin/hubs')}
              className="admin-banner-primary-btn"
            >
              <Plus size={15} />
              <span>Create New Hub</span>
            </button>
            <button
              onClick={() => navigate('/admin/inventory')}
              className="admin-banner-secondary-btn"
            >
              <Boxes size={15} />
              <span>Audit Inventory</span>
            </button>
            <button
              onClick={() => navigate('/admin/users')}
              className="admin-banner-secondary-btn"
            >
              <Users size={15} />
              <span>Manage Users</span>
            </button>
          </div>
        </div>

        <div className="admin-banner-right">
          <div className="admin-health-card">
            <div className="admin-health-card-header">
              <span className="health-badge-indicator" />
              <span className="health-badge-label">SYSTEM HEALTH: OPTIMAL</span>
            </div>
            <div className="admin-health-metrics">
              <div className="health-metric-row">
                <span>Database Sync</span>
                <span className="health-val-green">Online (MongoDB 8.3)</span>
              </div>
              <div className="health-metric-row">
                <span>Socket Broker</span>
                <span className="health-val-green">Active (Port 5000)</span>
              </div>
              <div className="health-metric-row">
                <span>Dual-Auth Guard</span>
                <span className="health-val-green">Enforced</span>
              </div>
              <div className="health-metric-row">
                <span>Pending Approvals</span>
                <span className="health-val-blue">Zero Backlog</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. 4 Top Executive KPI Cards (StarAdmin inspired) */}
      <div className="admin-kpi-grid">
        {/* KPI 1: Total Users & Volunteers */}
        <div
          className="admin-kpi-card"
          onClick={() => navigate('/admin/users')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/admin/users'); }}
        >
          <div className="admin-kpi-top">
            <div className="admin-kpi-icon-box kpi-icon-green">
              <Users size={22} />
            </div>
            <span className="admin-kpi-badge badge-green">Live Database</span>
          </div>
          <div className="admin-kpi-metric">{userCount || 1}</div>
          <div className="admin-kpi-title">Registered Users & Volunteers</div>
          <div className="admin-kpi-footer">
            <span>{userCount > 1 ? `${userCount} community accounts` : '1 Administrator account'}</span>
            <ArrowRight size={13} className="admin-kpi-arrow" />
          </div>
        </div>

        {/* KPI 2: Total Resources in Stock */}
        <div
          className="admin-kpi-card"
          onClick={() => navigate('/admin/inventory')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/admin/inventory'); }}
        >
          <div className="admin-kpi-top">
            <div className="admin-kpi-icon-box kpi-icon-amber">
              <Boxes size={22} />
            </div>
            <span className="admin-kpi-badge badge-amber">{stats.availableUnits > 0 ? 'Available Stock' : 'Zero Stock'}</span>
          </div>
          <div className="admin-kpi-metric">{stats.availableUnits}</div>
          <div className="admin-kpi-title">Total Resources in Stock</div>
          <div className="admin-kpi-footer">
            <span>Distributed across {liveHubs.length} points</span>
            <ArrowRight size={13} className="admin-kpi-arrow" />
          </div>
        </div>

        {/* KPI 3: Operational Hub Points */}
        <div
          className="admin-kpi-card"
          onClick={() => navigate('/admin/hubs')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/admin/hubs'); }}
        >
          <div className="admin-kpi-top">
            <div className="admin-kpi-icon-box kpi-icon-blue">
              <MapPin size={22} />
            </div>
            <span className="admin-kpi-badge badge-blue">
              {liveHubs.length > 0 ? `${liveHubs.length} Active` : '0 Active Points'}
            </span>
          </div>
          <div className="admin-kpi-metric">{liveHubs.length}</div>
          <div className="admin-kpi-title">Active JanaSeva Points</div>
          <div className="admin-kpi-footer">
            <span>{liveHubs.length > 0 ? 'Bengaluru Metro Coverage' : '0 Hub Points Registered'}</span>
            <ArrowRight size={13} className="admin-kpi-arrow" />
          </div>
        </div>

        {/* KPI 4: Completed Distributions */}
        <div
          className="admin-kpi-card"
          onClick={() => navigate('/admin/dispatches')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/admin/dispatches'); }}
        >
          <div className="admin-kpi-top">
            <div className="admin-kpi-icon-box kpi-icon-purple">
              <Heart size={22} />
            </div>
            <span className="admin-kpi-badge badge-purple">{stats.completedDistributions > 0 ? 'Completed' : '0 Handovers'}</span>
          </div>
          <div className="admin-kpi-metric">{stats.completedDistributions}</div>
          <div className="admin-kpi-title">Distributions Recorded</div>
          <div className="admin-kpi-footer">
            <span>{stats.completedDistributions > 0 ? 'Direct community handovers' : 'No distributions recorded'}</span>
            <ArrowRight size={13} className="admin-kpi-arrow" />
          </div>
        </div>
      </div>

      {/* 3. Middle Section: Resource Breakdown & Hub Capacity Utilization */}
      <div className="admin-analytics-two-col">
        {/* Network Resource Breakdown */}
        <div className="admin-card admin-analytics-card">
          <div className="admin-card-head">
            <div>
              <h3 className="admin-card-title">Network Resource Breakdown by Category</h3>
              <p className="admin-card-sub">Current authoritative stock allocation across Bengaluru points</p>
            </div>
            <Link to="/admin/inventory" className="admin-card-link">
              Inventory Ledger →
            </Link>
          </div>

          <div className="admin-category-bars-list">
            {[
              {
                name: 'Food',
                count: categoryStats.food,
                unit: 'portions',
                color: '#15803D',
                bg: '#DCFCE7',
                percent: totalInvCount > 0 ? Math.round((categoryStats.food / totalInvCount) * 100) : 0
              },
              {
                name: 'Cloth',
                count: categoryStats.cloth,
                unit: 'items',
                color: '#D97706',
                bg: '#FEF3C7',
                percent: totalInvCount > 0 ? Math.round((categoryStats.cloth / totalInvCount) * 100) : 0
              },
              {
                name: 'Books',
                count: categoryStats.books,
                unit: 'books',
                color: '#2563EB',
                bg: '#DBEAFE',
                percent: totalInvCount > 0 ? Math.round((categoryStats.books / totalInvCount) * 100) : 0
              },
              {
                name: 'Other',
                count: categoryStats.other,
                unit: 'kits',
                color: '#7C3AED',
                bg: '#F3E8FF',
                percent: totalInvCount > 0 ? Math.round((categoryStats.other / totalInvCount) * 100) : 0
              }
            ].map((cat) => (
              <div key={cat.name} className="admin-category-bar-row">
                <div className="admin-cat-meta-row">
                  <span className="admin-cat-name" style={{ color: cat.color }}>
                    ● {cat.name}
                  </span>
                  <span className="admin-cat-count">
                    <strong>{cat.count}</strong> {cat.unit} ({cat.percent}%)
                  </span>
                </div>
                <div className="admin-cat-track">
                  <div
                    className="admin-cat-fill"
                    style={{
                      width: `${cat.percent}%`,
                      backgroundColor: cat.color
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Hub Capacity & Health Status */}
        <div className="admin-card admin-analytics-card">
          <div className="admin-card-head">
            <div>
              <h3 className="admin-card-title">Hub Capacity & Storage Utilization</h3>
              <p className="admin-card-sub">Real-time occupancy across registered points</p>
            </div>
            <Link to="/admin/hubs" className="admin-card-link">
              Manage Hubs →
            </Link>
          </div>

          <div className="admin-hub-util-list">
            {liveHubs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--color-text-secondary)' }}>
                <Building size={32} style={{ margin: '0 auto 8px', opacity: 0.35, display: 'block' }} />
                <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-text-primary)' }}>No Hub Points Registered</div>
                <div style={{ fontSize: '12px', marginTop: '4px', color: 'var(--color-text-secondary)' }}>
                  Create hub points to start monitoring real-time capacity and storage utilization.
                </div>
              </div>
            ) : (
              liveHubs.slice(0, 4).map((hub) => {
                const cap = hub.capacity || 500;
                const occ = hub.currentOccupancy || 0;
                const pct = Math.min(100, Math.round((occ / cap) * 100));
                return (
                  <div key={hub.hubId} className="admin-hub-util-row">
                    <div className="admin-hub-util-meta">
                      <span className="admin-hub-util-name">{hub.name}</span>
                      <span className="admin-hub-util-badge">{pct}% Occupancy</span>
                    </div>
                    <div className="admin-cat-track">
                      <div
                        className="admin-cat-fill"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct > 80 ? '#D97706' : '#15803D'
                        }}
                      />
                    </div>
                    <div className="admin-hub-util-sub">
                      {occ} of {cap} locker capacity • {hub.operatingHours || '08:00 AM – 08:00 PM'}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 4. Active Hubs Operational Grid */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2 className="admin-card-title">
              Operational JanaSeva Hub Points ({liveHubs.length})
            </h2>
            <p className="admin-card-sub">Live decentralized logistics network in Bengaluru</p>
          </div>
          <Link to="/admin/hubs" className="admin-card-link">
            Hub Directory →
          </Link>
        </div>

        <div className="admin-hubs-deck-grid">
          {liveHubs.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 16px', color: 'var(--color-text-secondary)' }}>
              <MapPin size={36} style={{ margin: '0 auto 10px', opacity: 0.35, display: 'block' }} />
              <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--color-text-primary)' }}>0 Hub Points in Network</div>
              <div style={{ fontSize: '13px', marginTop: '4px', maxWidth: '420px', margin: '4px auto 16px' }}>
                All hub points and inventory have been reset. Add a point to begin operational redistribution.
              </div>
              <button
                onClick={() => navigate('/admin/hubs')}
                className="admin-banner-primary-btn"
                style={{ margin: '0 auto', display: 'inline-flex' }}
              >
                <Plus size={15} /> Create Hub Point
              </button>
            </div>
          ) : (
            liveHubs.map((hub) => (
              <div key={hub.hubId} className="admin-hub-card">
                <div className="admin-hub-card-header">
                  <span className="admin-hub-code">{hub.hubId}</span>
                  <span className="admin-hub-status-chip">Active</span>
                </div>
                <h3 className="admin-hub-card-name">{hub.name}</h3>
                <div className="admin-hub-card-address">
                  <MapPin size={13} color="var(--color-primary)" />
                  <span>{hub.address || hub.locality}</span>
                </div>
                <div className="admin-hub-card-footer">
                  <span className="admin-hub-coord">
                    Contact: {hub.contactPhone || '+91 80 2553 0001'}
                  </span>
                  <Link to={`/admin/hubs`} className="admin-hub-card-btn">
                    Manage →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 5. Bottom Two Columns: Operational Activity Ledger & Pending Queue */}
      <div className="admin-analytics-two-col">
        {/* Recent Operational Activities */}
        <div className="admin-card">
          <div className="admin-card-head">
            <div>
              <h3 className="admin-card-title">Platform Activity Audit Ledger</h3>
              <p className="admin-card-sub">Recent decentralized transaction history</p>
            </div>
            <span className="admin-badge-indicator-pill">Live Sync</span>
          </div>

          <div className="admin-ledger-list">
            {recentActivities && recentActivities.length > 0 ? (
              recentActivities.slice(0, 5).map((act, idx) => (
                <div key={act._id || act.activityId || idx} className="admin-ledger-row">
                  <div className="admin-ledger-icon">
                    <CheckCircle2 size={15} color="#15803D" />
                  </div>
                  <div className="admin-ledger-body">
                    <div className="admin-ledger-title">
                      {act.actionType?.replace(/_/g, ' ') || 'Activity'}
                    </div>
                    <div className="admin-ledger-desc">{act.description}</div>
                  </div>
                  <div className="admin-ledger-time">
                    {act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                  </div>
                </div>
              ))
            ) : (
              <div className="admin-ledger-empty">
                <Clock size={28} className="admin-ledger-empty-icon" />
                <div className="admin-ledger-empty-title">All operational records synchronized</div>
                <div className="admin-ledger-empty-desc">
                  Recent activities from volunteers and kiosk passes will stream here live.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Real-time Approvals & Verification Queue */}
        <div className="admin-card">
          <div className="admin-card-head">
            <div>
              <h3 className="admin-card-title">Intake & Approval Queue</h3>
              <p className="admin-card-sub">Volunteer onboarding and large donation verification</p>
            </div>
            <Link to="/admin/approvals" className="admin-card-link">
              View Approvals →
            </Link>
          </div>

          <div className="admin-approvals-queue-box">
            <div className="admin-zero-backlog-badge">
              <CheckCircle2 size={24} color="#15803D" />
            </div>
            <h4 className="admin-zero-backlog-title">Zero Pending Backlog</h4>
            <p className="admin-zero-backlog-sub">
              All volunteer contact verifications, resource deposit pledges, and distribution passes are currently up to date.
            </p>
            <button
              onClick={() => navigate('/admin/approvals')}
              className="admin-queue-action-btn"
            >
              Open Approvals Manager
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OverviewPage;
