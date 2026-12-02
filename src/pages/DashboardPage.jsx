import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import volunteerService from '../services/volunteerService';
import hubService from '../services/hubService';
import {
  Card,
  Banner,
  Button,
  Spinner,
  ErrorState,
  JanaSevaMap
} from '@janaseva/ui';
import {
  Compass,
  ArrowRight,
  Package,
  MapPin,
  CheckCircle2,
  Clock,
  RotateCw,
  ChevronRight,
  PlusCircle,
  Bell,
  Sparkles,
  Award,
  Users,
  Heart,
  TrendingUp,
  Calendar,
  AlertCircle,
  Building2,
  ShieldCheck,
  Gift
} from 'lucide-react';

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [nearbyHub, setNearbyHub] = useState(null);
  const [nearbyHubs, setNearbyHubs] = useState([]);
  const [publicStats, setPublicStats] = useState(null);
  const [notifications, setNotifications] = useState([]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const [dashData, hubData, statsData, notifData] = await Promise.all([
        volunteerService.getDashboard(),
        hubService.getHubs({ limit: 6 }).catch(() => ({ hubs: [] })),
        hubService.getPublicStats().catch(() => null),
        volunteerService.getNotifications().catch(() => [])
      ]);
      setDashboardData(dashData);
      const hubList = hubData?.hubs || [];
      setNearbyHubs(hubList);
      if (hubList.length > 0) {
        setNearbyHub((prev) => (prev && hubList.some((h) => h.hubId === prev.hubId) ? prev : hubList[0]));
      } else {
        setNearbyHub(null);
      }
      setPublicStats(statsData);
      setNotifications(notifData || []);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
      setError(err.response?.data?.error?.message || 'Could not retrieve volunteer dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();

    const handleUpdate = () => {
      fetchDashboard();
    };

    window.addEventListener('janaseva:notification', handleUpdate);
    window.addEventListener('janaseva:inventory_updated', handleUpdate);

    let unsubscribeAct = null;
    let unsubscribeRes = null;
    import('../services/socket')
      .then(({ subscribeToVolunteerActivity, subscribeToReservationUpdates }) => {
        unsubscribeAct = subscribeToVolunteerActivity(handleUpdate);
        unsubscribeRes = subscribeToReservationUpdates(handleUpdate);
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('janaseva:notification', handleUpdate);
      window.removeEventListener('janaseva:inventory_updated', handleUpdate);
      if (unsubscribeAct) unsubscribeAct();
      if (unsubscribeRes) unsubscribeRes();
    };
  }, []);

  const getDeadlineText = (deadline) => {
    if (!deadline) return null;
    const diffMs = new Date(deadline).getTime() - Date.now();
    if (diffMs <= 0) return 'Deadline expired';
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `Ends in ${hours}h ${mins}m`;
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  if (loading) {
    return (
      <div className="volunteer-loading-state">
        <Spinner size="lg" />
        <div className="volunteer-loading-text">Loading volunteer dashboard metrics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '24px 0' }}>
        <ErrorState
          title="Dashboard Unavailable"
          message={error}
          action={
            <Button variant="primary" size="md" icon={<RotateCw size={14} />} onClick={fetchDashboard}>
              Retry Connection
            </Button>
          }
        />
      </div>
    );
  }

  const volunteer = dashboardData?.volunteer || user;
  const metrics = dashboardData?.metrics || {
    resourcesContributed: 0,
    donationsSubmitted: 0,
    collectionsCompleted: 0,
    distributionsRecorded: 0
  };
  const activeReservations = dashboardData?.activeReservations || [];
  const urgentReservation = activeReservations[0];
  const recentActivities = dashboardData?.recentActivities || [];

  const totalPoints =
    (metrics.donationsSubmitted * 10) +
    (metrics.collectionsCompleted * 15) +
    (metrics.distributionsRecorded * 25);
  const level = Math.max(1, Math.floor(totalPoints / 100) + 1);
  const pointsInLevel = totalPoints % 100;
  const pointsToNext = 100 - pointsInLevel;
  const progressPercent = Math.min(100, Math.round((pointsInLevel / 100) * 100));
  const strokeDashoffset = Math.max(0, 264 - (264 * progressPercent) / 100);

  const getRankTitle = (lvl) => {
    if (lvl >= 5) return 'Community Hero';
    if (lvl >= 4) return 'Kindness Champion';
    if (lvl >= 3) return 'Dedicated Volunteer';
    if (lvl >= 2) return 'Active Contributor';
    return 'Community Helper';
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const volunteerIdDisplay =
    volunteer?.volunteerId ||
    (volunteer?._id ? `VOL-${volunteer._id.toString().slice(-4).toUpperCase()}` : 'VOL-ACTIVE');

  const totalActivitiesCount =
    (metrics.donationsSubmitted || 0) +
    (metrics.collectionsCompleted || 0) +
    (metrics.distributionsRecorded || 0);

  return (
    <div className="volunteer-dashboard-stack">
      {/* 1. Urgent Reservation Deadline Alert Banner */}
      {urgentReservation && (
        <Banner
          variant="warning"
          message={
            <span>
              <strong>URGENT COLLECTION DEADLINE:</strong> {urgentReservation.quantity} {urgentReservation.unit || 'items'} ({urgentReservation.itemName || urgentReservation.category || 'Resources'}) at{' '}
              <strong>{urgentReservation.hubName || urgentReservation.hubId}</strong> — Pass Code:{' '}
              <span className="volunteer-pass-chip">{urgentReservation.collectionToken || 'ACTIVE'}</span>{' '}
              <span style={{ fontWeight: 700, color: 'var(--color-danger)' }}>
                ({getDeadlineText(urgentReservation.pickupDeadline || urgentReservation.expiresAt || (Date.now() + 3600000))})
              </span>
            </span>
          }
          action={
            <NavLink to="/reservations" className="volunteer-alert-btn">
              View Pass <ArrowRight size={13} />
            </NavLink>
          }
        />
      )}

      {/* 2. Welcome Hero Section & Volunteer Level Split (H-care inspired) */}
      <div className="volunteer-hero-grid">
        {/* Left Hero Card */}
        <div className="volunteer-hero-card">
          <div className="volunteer-hero-header">
            <div className="volunteer-hero-status-pill">
              <Sparkles size={14} color="#15803D" />
              <span>Active Community Volunteer</span>
            </div>
            <div className="volunteer-hero-date-badge">
              <Calendar size={13} />
              <span>{todayFormatted}</span>
            </div>
          </div>

          <h1 className="volunteer-hero-title">
            {getGreeting()}, {volunteer?.name || 'Volunteer'}!
          </h1>
          <p className="volunteer-hero-subtitle">
            Every small contribution creates a meaningful change in someone's life. Here is your community resource overview.
          </p>

          {/* Quick Metric Highlights Strip */}
          <div className="volunteer-hero-strip">
            <div className="volunteer-strip-item">
              <span className="volunteer-strip-label">Volunteer ID</span>
              <span className="volunteer-strip-value" style={{ fontFamily: 'monospace' }}>
                {volunteerIdDisplay}
              </span>
            </div>
            <div className="volunteer-strip-divider" />
            <div className="volunteer-strip-item">
              <span className="volunteer-strip-label">Current Level</span>
              <span className="volunteer-strip-value">Level {level} • {getRankTitle(level)}</span>
            </div>
            <div className="volunteer-strip-divider" />
            <div className="volunteer-strip-item">
              <span className="volunteer-strip-label">Network Status</span>
              <span className="volunteer-strip-badge">Verified Active</span>
            </div>
          </div>
        </div>

        {/* Right Level & Gamification Card */}
        <div className="volunteer-level-card">
          <div className="volunteer-level-card-header">
            <span className="volunteer-level-card-tag">VOLUNTEER LEVEL</span>
            <span className="volunteer-level-points-pill">{totalPoints} Pts</span>
          </div>

          {/* Animated Circular SVG Progress Ring */}
          <div className="volunteer-ring-container">
            <svg width="104" height="104" viewBox="0 0 100 100" aria-hidden="true" className="volunteer-progress-svg">
              <circle cx="50" cy="50" r="42" fill="none" stroke="#E2E8F0" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#15803D"
                strokeWidth="8"
                strokeDasharray="264"
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 50 50)"
                style={{ transition: 'stroke-dashoffset 0.8s ease' }}
              />
            </svg>
            <div className="volunteer-ring-inner">
              <span className="volunteer-ring-level-num">{level}</span>
              <span className="volunteer-ring-level-lbl">LEVEL</span>
            </div>
          </div>

          <div className="volunteer-level-info">
            <div className="volunteer-level-title">{getRankTitle(level)}</div>
            <div className="volunteer-level-sub">
              {progressPercent}% completed to Level {level + 1}
            </div>
          </div>

          <div
            onClick={() => navigate('/profile')}
            className="volunteer-level-next-bar"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter') navigate('/profile'); }}
          >
            <span>{pointsToNext} points to Level {level + 1}</span>
            <ChevronRight size={14} />
          </div>
        </div>
      </div>

      {/* 3. 4 Modern KPI Cards Grid */}
      <div className="volunteer-kpi-grid">
        {/* Card 1: Total Points */}
        <div
          className="volunteer-kpi-card"
          onClick={() => navigate('/impact')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/impact'); }}
        >
          <div className="volunteer-kpi-top">
            <div className="volunteer-kpi-icon-box volunteer-icon-green">
              <Award size={20} />
            </div>
            <span className="volunteer-kpi-badge volunteer-badge-green">Verified</span>
          </div>
          <div className="volunteer-kpi-value">{totalPoints}</div>
          <div className="volunteer-kpi-label">JanaSeva Points</div>
          <div className="volunteer-kpi-desc">Earned through volunteer participation</div>
        </div>

        {/* Card 2: Total Contributions */}
        <div
          className="volunteer-kpi-card"
          onClick={() => navigate('/contribute')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/contribute'); }}
        >
          <div className="volunteer-kpi-top">
            <div className="volunteer-kpi-icon-box volunteer-icon-amber">
              <Package size={20} />
            </div>
            <span className="volunteer-kpi-badge volunteer-badge-amber">{metrics.resourcesContributed || 0} units</span>
          </div>
          <div className="volunteer-kpi-value">{metrics.donationsSubmitted || 0}</div>
          <div className="volunteer-kpi-label">Pledged Contributions</div>
          <div className="volunteer-kpi-desc">Resource deposits accepted at Hubs</div>
        </div>

        {/* Card 3: Collections Completed */}
        <div
          className="volunteer-kpi-card"
          onClick={() => navigate('/reservations')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/reservations'); }}
        >
          <div className="volunteer-kpi-top">
            <div className="volunteer-kpi-icon-box volunteer-icon-blue">
              <Users size={20} />
            </div>
            <span className="volunteer-kpi-badge volunteer-badge-blue">Kiosk Verified</span>
          </div>
          <div className="volunteer-kpi-value">{metrics.collectionsCompleted || 0}</div>
          <div className="volunteer-kpi-label">Completed Collections</div>
          <div className="volunteer-kpi-desc">Batches safely collected from points</div>
        </div>

        {/* Card 4: Community Distributions */}
        <div
          className="volunteer-kpi-card"
          onClick={() => navigate('/distributions')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') navigate('/distributions'); }}
        >
          <div className="volunteer-kpi-top">
            <div className="volunteer-kpi-icon-box volunteer-icon-purple">
              <Heart size={20} />
            </div>
            <span className="volunteer-kpi-badge volunteer-badge-purple">+25 pts / handover</span>
          </div>
          <div className="volunteer-kpi-value">{metrics.distributionsRecorded || 0}</div>
          <div className="volunteer-kpi-label">Distributions Recorded</div>
          <div className="volunteer-kpi-desc">Handed directly to community recipients</div>
        </div>
      </div>

      {/* 4. Visual Impact Trends & Activity Mobilization Analytics */}
      <div className="volunteer-analytics-card">
        <div className="volunteer-card-header">
          <div>
            <h3 className="volunteer-card-title">Community Mobilization Analytics</h3>
            <p className="volunteer-card-subtitle">Real-time breakdown of your verified contributions, collections, and handovers</p>
          </div>
          <div className="volunteer-chart-legend">
            <span className="legend-item"><span className="legend-dot dot-green" /> Distributions (+25 pts)</span>
            <span className="legend-item"><span className="legend-dot dot-blue" /> Collections (+15 pts)</span>
            <span className="legend-item"><span className="legend-dot dot-amber" /> Donations (+10 pts)</span>
          </div>
        </div>

        {/* Dynamic Activity Tracker */}
        {totalActivitiesCount === 0 ? (
          <div
            style={{
              padding: '24px 20px',
              backgroundColor: '#F8FAFC',
              borderRadius: '16px',
              border: '1px solid #E2E8F0',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#214B3D',
                    backgroundColor: '#D7E3DA',
                    padding: '3px 10px',
                    borderRadius: '9999px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  <TrendingUp size={13} /> Live Mobilization Tracker
                </span>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', margin: '8px 0 2px 0' }}>
                  No Volunteer Activity Logged in Current Cycle
                </h4>
                <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>
                  As you make resource deposits, pick up reserved batches from Hubs, and complete handovers, your monthly distribution ratio will chart dynamically here.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <NavLink
                  to="/contribute"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#214B3D',
                    color: '#FFFFFF',
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    fontSize: '12px',
                    fontWeight: 600,
                    textDecoration: 'none'
                  }}
                >
                  <PlusCircle size={14} /> Contribute Resources
                </NavLink>
                <NavLink
                  to="/explore"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#FFFFFF',
                    color: '#214B3D',
                    border: '1px solid #E2E8F0',
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    fontSize: '12px',
                    fontWeight: 600,
                    textDecoration: 'none'
                  }}
                >
                  <Compass size={14} /> Browse Stock
                </NavLink>
              </div>
            </div>

            {/* Quick Points Earning Rules Bar */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div style={{ backgroundColor: '#FFFFFF', padding: '12px 14px', borderRadius: '12px', border: '1px solid #DCE5DE' }}>
                <div style={{ fontSize: '11px', color: '#2F6B48', fontWeight: 700 }}>STEP 1 • INTAKE</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#26372F', marginTop: '2px' }}>Pledge Donation</div>
                <div style={{ fontSize: '11px', color: '#5E7065', marginTop: '2px' }}>Deposit meal packs, clothes, books (+10 pts)</div>
              </div>
              <div style={{ backgroundColor: '#FFFFFF', padding: '12px 14px', borderRadius: '12px', border: '1px solid #DCE5DE' }}>
                <div style={{ fontSize: '11px', color: '#214B3D', fontWeight: 700 }}>STEP 2 • COLLECTION</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#26372F', marginTop: '2px' }}>Pickup from Hub</div>
                <div style={{ fontSize: '11px', color: '#5E7065', marginTop: '2px' }}>Unlock kiosk locker via pass (+15 pts)</div>
              </div>
              <div style={{ backgroundColor: '#FFFFFF', padding: '12px 14px', borderRadius: '12px', border: '1px solid #DCE5DE' }}>
                <div style={{ fontSize: '11px', color: '#15803D', fontWeight: 700 }}>STEP 3 • HANDOVER</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#26372F', marginTop: '2px' }}>Distribute to Community</div>
                <div style={{ fontSize: '11px', color: '#5E7065', marginTop: '2px' }}>Deliver items with proof upload (+25 pts)</div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ height: '18px', backgroundColor: '#EFF4F0', borderRadius: '9999px', overflow: 'hidden', display: 'flex' }}>
              {metrics.distributionsRecorded > 0 && (
                <div
                  style={{
                    width: `${(metrics.distributionsRecorded / totalActivitiesCount) * 100}%`,
                    backgroundColor: '#15803D',
                    transition: 'width 0.5s ease'
                  }}
                  title={`Distributions: ${metrics.distributionsRecorded}`}
                />
              )}
              {metrics.collectionsCompleted > 0 && (
                <div
                  style={{
                    width: `${(metrics.collectionsCompleted / totalActivitiesCount) * 100}%`,
                    backgroundColor: '#214B3D',
                    transition: 'width 0.5s ease'
                  }}
                  title={`Collections: ${metrics.collectionsCompleted}`}
                />
              )}
              {metrics.donationsSubmitted > 0 && (
                <div
                  style={{
                    width: `${(metrics.donationsSubmitted / totalActivitiesCount) * 100}%`,
                    backgroundColor: '#6B9E78',
                    transition: 'width 0.5s ease'
                  }}
                  title={`Donations: ${metrics.donationsSubmitted}`}
                />
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748B' }}>
              <span>{metrics.distributionsRecorded || 0} Handovers Completed</span>
              <span>{metrics.collectionsCompleted || 0} Pickups Logged</span>
              <span>{metrics.donationsSubmitted || 0} Deposits Pledged</span>
            </div>
          </div>
        )}
      </div>

      {/* 5. Middle Grid: Recent Activities, Nearby Points, Quick Actions & Notifications */}
      <div className="volunteer-two-col-grid">
        {/* Left Column: Recent Activity Timeline */}
        <Card className="volunteer-panel-card">
          <div className="volunteer-panel-header">
            <div>
              <h3 className="volunteer-panel-title">Recent Activity Timeline</h3>
              <p className="volunteer-panel-subtitle">Verified platform handovers and deposits</p>
            </div>
            <NavLink to="/activities" className="volunteer-view-all-link">
              View All <ArrowRight size={13} />
            </NavLink>
          </div>

          <div className="volunteer-activities-list">
            {recentActivities && recentActivities.length > 0 ? (
              recentActivities.slice(0, 5).map((item, idx) => {
                const isPledged = item.actionType === 'DONATION_RECEIVED' || item.actionType === 'donation_pledged';
                const isAccepted = item.actionType === 'donation_accepted';
                const isCollection = item.actionType === 'RESERVATION_COLLECTED' || item.actionType === 'collection_completed';
                const isDist = item.actionType === 'DISTRIBUTION_RECORDED' || item.actionType === 'distribution_recorded';

                const label = isDist
                  ? 'Distribution Recorded'
                  : isCollection
                  ? 'Collection Completed'
                  : isAccepted
                  ? 'Contribution Accepted'
                  : isPledged
                  ? 'Donation Intake'
                  : item.actionType?.replace(/_/g, ' ') || 'Community Activity';

                const actType = (item.actionType || item.activityType || '').toUpperCase();
                const isReg = actType === 'USER_REGISTERED' || actType.includes('REGISTERED');
                const pointsText = isDist
                  ? '+25 pts'
                  : isCollection
                  ? '+15 pts'
                  : isPledged
                  ? 'Confirmed'
                  : isReg
                  ? 'Joined'
                  : actType === 'DONATION_REJECTED'
                  ? '0 pts'
                  : actType === 'RESERVATION_CANCELLED'
                  ? 'Cancelled'
                  : '+10 pts';

                const colorClass = isDist ? 'tag-purple' : isCollection ? 'tag-blue' : 'tag-green';

                const timeStr = item.createdAt || item.timestamp
                  ? new Date(item.createdAt || item.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })
                  : 'Today';

                return (
                  <div key={item._id || item.activityId || idx} className="volunteer-activity-row">
                    <div className={`volunteer-activity-bullet ${colorClass}`}>
                      <CheckCircle2 size={14} />
                    </div>
                    <div className="volunteer-activity-content">
                      <div className="volunteer-activity-top-line">
                        <span className="volunteer-activity-name">{label}</span>
                        <span className="volunteer-activity-time">{timeStr}</span>
                      </div>
                      <div className="volunteer-activity-desc">
                        {item.description || `${item.quantity || 1} units • ${item.hubId || 'Hub'}`}
                      </div>
                    </div>
                    <span className={`volunteer-activity-badge ${colorClass}`}>{pointsText}</span>
                  </div>
                );
              })
            ) : (
              <div className="volunteer-empty-state">
                <Package size={32} className="volunteer-empty-icon" />
                <div className="volunteer-empty-title">No recent activity recorded yet</div>
                <div className="volunteer-empty-sub">Pledge a contribution or reserve resources to start earning points.</div>
                <NavLink to="/contribute" className="volunteer-empty-action">
                  Contribute Resources →
                </NavLink>
              </div>
            )}
          </div>
        </Card>

        {/* Right Column: Nearby JanaSeva Points */}
        <Card className="volunteer-panel-card">
          <div className="volunteer-panel-header">
            <div>
              <h3 className="volunteer-panel-title">Nearby JanaSeva Points</h3>
              <p className="volunteer-panel-subtitle">Decentralized storage lockers in Bengaluru</p>
            </div>
            <NavLink to="/points" className="volunteer-view-all-link">
              View All <ArrowRight size={13} />
            </NavLink>
          </div>

          {nearbyHubs.length > 0 ? (
            <>
              {/* Mini Interactive OpenStreetMap Viewport */}
              <div className="volunteer-map-viewport">
                <JanaSevaMap
                  hubs={nearbyHubs}
                  selectedHubId={nearbyHub?.hubId}
                  onSelectHub={(id) => {
                    const found = nearbyHubs.find((h) => h.hubId === id);
                    if (found) setNearbyHub(found);
                  }}
                  mini={true}
                  height="160px"
                  showRadius={true}
                  radiusKm={3}
                />
              </div>

              {/* Selected Live Hub Details Card */}
              {nearbyHub ? (
                <div className="volunteer-hub-detail-box">
                  <div className="volunteer-hub-detail-left">
                    <div className="volunteer-hub-title-row">
                      <MapPin size={15} color="var(--color-primary)" />
                      <span className="volunteer-hub-name">{nearbyHub.name}</span>
                      <span className="volunteer-hub-status-chip">Active</span>
                    </div>
                    <div className="volunteer-hub-address">
                      {nearbyHub.address || nearbyHub.locality || 'Bengaluru, Karnataka'}
                    </div>
                    <div className="volunteer-hub-timing">
                      Operating Hours: {typeof nearbyHub.operatingHours === 'string' ? nearbyHub.operatingHours : '08:00 AM – 08:00 PM'}
                    </div>
                  </div>
                  <NavLink
                    to={`/hubs/${nearbyHub.hubId}`}
                    className="volunteer-hub-action-btn"
                  >
                    View Point →
                  </NavLink>
                </div>
              ) : (
                <div className="volunteer-empty-state">
                  <MapPin size={24} className="volunteer-empty-icon" />
                  <div>Select a hub pin on the map to view operating specifications.</div>
                </div>
              )}
            </>
          ) : (
            <div
              style={{
                textAlign: 'center',
                padding: '36px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px'
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  backgroundColor: '#F3F6F2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#214B3D'
                }}
              >
                <Building2 size={24} />
              </div>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>
                No Active Hub Points in Database
              </div>
              <p style={{ fontSize: '13px', color: '#64748B', margin: 0, maxWidth: '320px', lineHeight: 1.5 }}>
                Decentralized physical points allow volunteers to drop off and retrieve resource batches. When new hubs are registered, they will appear here.
              </p>
              <NavLink
                to="/points"
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#15803D',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                Explore JanaSeva Points Directory →
              </NavLink>
            </div>
          )}
        </Card>
      </div>

      {/* 6. Quick Action Tiles & Notifications Row */}
      <div className="volunteer-two-col-grid">
        {/* Quick Actions Grid */}
        <Card className="volunteer-panel-card">
          <div className="volunteer-panel-header">
            <div>
              <h3 className="volunteer-panel-title">Quick Actions</h3>
              <p className="volunteer-panel-subtitle">Common volunteer tasks and shortcuts</p>
            </div>
          </div>

          <div className="volunteer-quick-actions-grid">
            {[
              {
                title: 'Contribute Resources',
                desc: 'Give food, clothes or books',
                icon: PlusCircle,
                path: '/contribute',
                color: '#15803D',
                bg: '#DCFCE7'
              },
              {
                title: 'Explore Resources',
                desc: 'Browse available hub stock',
                icon: Compass,
                path: '/explore',
                color: '#214B3D',
                bg: '#E4EFE7'
              },
              {
                title: 'My Reservations',
                desc: 'Active collection passes',
                icon: Clock,
                path: '/reservations',
                color: '#2F6B48',
                bg: '#E2EDE6'
              },
              {
                title: 'JanaSeva Points',
                desc: 'Find decentralized hubs',
                icon: MapPin,
                path: '/points',
                color: '#166534',
                bg: '#DCFCE7'
              }
            ].map(({ title, desc, icon: Icon, path, color, bg }) => (
              <NavLink
                key={title}
                to={path}
                className="volunteer-quick-tile"
              >
                <div className="volunteer-quick-icon" style={{ backgroundColor: bg, color }}>
                  <Icon size={20} />
                </div>
                <div>
                  <div className="volunteer-quick-title">{title}</div>
                  <div className="volunteer-quick-desc">{desc}</div>
                </div>
                <ArrowRight size={14} className="volunteer-quick-arrow" />
              </NavLink>
            ))}
          </div>
        </Card>

        {/* Notifications Feed & Community Mission Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Notifications Card */}
          <Card className="volunteer-panel-card">
            <div className="volunteer-panel-header">
              <div>
                <h3 className="volunteer-panel-title">Notifications</h3>
                <p className="volunteer-panel-subtitle">System and hub updates</p>
              </div>
              <NavLink to="/notifications" className="volunteer-view-all-link">
                View All <ArrowRight size={13} />
              </NavLink>
            </div>

            <div className="volunteer-notifs-list">
              {notifications && notifications.length > 0 ? (
                notifications.slice(0, 3).map((n, idx) => (
                  <div key={n._id || n.notificationId || idx} className="volunteer-notif-item">
                    <span className="volunteer-notif-icon-bubble">
                      {n.type === 'reservation' ? '⏰' : n.type === 'inventory' ? '📦' : '🔔'}
                    </span>
                    <div className="volunteer-notif-body">
                      <div className="volunteer-notif-title">{n.title}</div>
                      <div className="volunteer-notif-msg">{n.message || n.subtitle}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="volunteer-empty-state-sm">
                  <Bell size={20} className="volunteer-empty-icon" />
                  <span>No unread notifications at this time.</span>
                </div>
              )}
            </div>
          </Card>

          {/* Community Mission Card */}
          <div className="volunteer-mission-banner">
            <div className="volunteer-mission-tag">COMMUNITY MISSION</div>
            <h3 className="volunteer-mission-title">
              Help. Share.<br />Create Lasting Impact.
            </h3>
            <p className="volunteer-mission-text">
              Join hands with neighboring Hub coordinators to ensure no surplus food or essential supplies go unused.
            </p>
            <div className="volunteer-mission-footer">
              <span className="volunteer-mission-motto">Together we grow 🌱</span>
              <NavLink to="/points" className="volunteer-mission-btn">
                Explore Hubs →
              </NavLink>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;