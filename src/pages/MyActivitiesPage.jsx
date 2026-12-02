import React, { useState, useEffect } from 'react';
import {
  Clock,
  Package,
  Truck,
  HeartHandshake,
  Upload,
  Camera,
  Check,
  RotateCw
} from 'lucide-react';
import { Button, Modal, Spinner, EmptyState, ErrorState } from '@janaseva/ui';
import volunteerService from '../services/volunteerService';

export function MyActivitiesPage() {
  // Tabs: 'All' | 'Contributions' | 'Reservations' | 'Collections' | 'Distributions'
  const [activeTab, setActiveTab] = useState('All');

  // Modals for Showcase Screens 14, 15, 16
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [distributionModalOpen, setDistributionModalOpen] = useState(false);
  const [proofModalOpen, setProofModalOpen] = useState(false);

  // Fulfillment State
  const [distributionStage, setDistributionStage] = useState('IN TRANSIT'); // 'JANASEVA' | 'IN TRANSIT' | 'DISTRIBUTED'
  const [proofUploaded, setProofUploaded] = useState(false);
  const [proofComments, setProofComments] = useState('');

  // Live activities state
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchActivities = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await volunteerService.getActivities();
      setActivities(data || []);
    } catch (err) {
      console.error('Failed to load activities:', err);
      setError(err.response?.data?.error?.message || 'Could not load your activity ledger.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, []);

  // Map backend VolunteerActivity records to visual representation
  const mappedActivities = activities.map((act) => {
    const type = (act.actionType || act.activityType || '').toUpperCase();
    const isDonation = type.startsWith('DONATION');
    const isCollection = type === 'RESERVATION_COLLECTED' || type.startsWith('COLLECTION');
    const isReservation = type.startsWith('RESERVATION') && !isCollection;
    const isDistribution = type.startsWith('DISTRIBUTION');

    let tab = 'Contributions';
    let title = type === 'USER_REGISTERED' ? 'Volunteer Account Activated' : 'Community Activity';
    let Icon = HeartHandshake;
    let color = '#214B3D';
    let bg = '#D7E3DA';
    let points = 'Verified';

    if (isDonation) {
      tab = 'Contributions';
      title =
        type === 'DONATION_ACCEPTED'
          ? 'Contribution Accepted'
          : type === 'DONATION_PARTIAL'
          ? 'Contribution Partially Accepted'
          : type === 'DONATION_REJECTED'
          ? 'Contribution Rejected'
          : 'Contribution Pledged';
      Icon = HeartHandshake;
      color = type === 'DONATION_REJECTED' ? '#B91C1C' : '#214B3D';
      bg = type === 'DONATION_REJECTED' ? '#FEE2E2' : '#D7E3DA';
      points =
        type === 'DONATION_ACCEPTED' || type === 'DONATION_PARTIAL'
          ? '+10 points'
          : type === 'DONATION_REJECTED'
          ? '0 points'
          : 'Pledged';
    } else if (isReservation) {
      tab = 'Reservations';
      title = type === 'RESERVATION_CANCELLED' ? 'Reservation Cancelled' : 'Resource Reservation';
      Icon = Clock;
      color = type === 'RESERVATION_CANCELLED' ? '#68766E' : '#214B3D';
      bg = type === 'RESERVATION_CANCELLED' ? '#F3F6F2' : '#D7E3DA';
      points = type === 'RESERVATION_CANCELLED' ? 'Cancelled' : 'Confirmed';
    } else if (isCollection) {
      tab = 'Collections';
      title = 'Collection Completed';
      Icon = Package;
      color = '#946200';
      bg = '#FDF4E2';
      points = '+15 points';
    } else if (isDistribution) {
      tab = 'Distributions';
      title = 'Distribution Recorded';
      Icon = Truck;
      color = '#2F6B48';
      bg = '#E2EDE6';
      points = '+25 points';
    }

    const rawTimestamp = act.createdAt || act.timestamp;
    const dateObj = rawTimestamp ? new Date(rawTimestamp) : new Date();
    const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

    return {
      id: act._id || act.activityId,
      tab,
      title,
      subtitle: act.summary || act.description || `${act.quantity || 1} ${act.unit || 'units'} • ${act.hubName || act.hubId || 'Hub'}`,
      time: timeStr,
      date: dateStr,
      points,
      icon: Icon,
      color,
      bg
    };
  });

  const filteredItems = mappedActivities.filter(
    (item) => activeTab === 'All' || item.tab === activeTab
  );

  return (
    <div style={{ maxWidth: '840px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header matching Showcase Screen 13 */}
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0' }}>
          My Activity
        </h1>
        <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
          Real-time activity ledger tracking your contributions, reservations, collections, and distributions.
        </p>
      </div>

      {/* Tabs Bar matching Showcase Screen 13 */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #E1E7E2', paddingBottom: '12px', overflowX: 'auto' }}>
        {['All', 'Contributions', 'Reservations', 'Collections', 'Distributions'].map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '8px 20px',
                borderRadius: '9999px',
                border: isActive ? '1px solid #214B3D' : '1px solid #E1E7E2',
                backgroundColor: isActive ? '#214B3D' : '#FFFFFF',
                color: isActive ? '#FFFFFF' : '#68766E',
                fontSize: '13px',
                fontWeight: isActive ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Timeline Feed matching Showcase Screen 13 */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '260px', gap: '16px' }}>
          <Spinner size="lg" />
          <div style={{ color: 'var(--color-text-secondary)', fontSize: '14px' }}>Loading volunteer activity records...</div>
        </div>
      ) : error ? (
        <ErrorState
          title="Could Not Load Activities"
          message={error}
          action={
            <Button variant="primary" size="md" icon={<RotateCw size={14} />} onClick={fetchActivities}>
              Retry Connection
            </Button>
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title={`No ${activeTab} Records Found`}
          message={`You currently have no recorded ${activeTab.toLowerCase()} in your ledger.`}
          action={
            <Button variant="primary" size="md" onClick={() => setActiveTab('All')}>
              View All Activities
            </Button>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Activity Feed
          </div>

          {filteredItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px solid #E5E7EB',
                  padding: '18px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      backgroundColor: item.bg,
                      color: item.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Icon size={22} />
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#1F2937' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '13px', color: '#6B7280' }}>
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ textAlign: 'right' }}>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: item.color,
                        display: 'block'
                      }}
                    >
                      {item.points}
                    </span>
                    <span style={{ fontSize: '11px', color: '#9CA3AF' }}>{item.time}</span>
                  </div>

                  {item.tab === 'Collections' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setCollectionModalOpen(true)}
                      style={{ borderRadius: '9999px', fontSize: '12px' }}
                    >
                      Collection Task
                    </Button>
                  )}

                  {item.tab === 'Distributions' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setDistributionModalOpen(true)}
                      style={{ borderRadius: '9999px', fontSize: '12px', backgroundColor: '#214B3D' }}
                    >
                      Track Progress
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* SCREEN 14: Collection Flow Modal                                */}
      {/* ============================================================== */}
      {collectionModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(38, 55, 47, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '24px',
              padding: '32px',
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 20px 40px rgba(0,0,0,0.15)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '20px' }}>📦</span>
                <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#26372F', margin: 0 }}>
                  Collection Task
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCollectionModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '18px', color: '#68766E', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '16px', borderRadius: '16px', backgroundColor: '#F3F6F2', border: '1px solid #E1E7E2', marginBottom: '20px' }}>
              <div style={{ fontSize: '12px', color: '#68766E' }}>JanaSeva Point 04</div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#26372F', marginTop: '2px' }}>Food • 5 portions</div>
              <div style={{ marginTop: '12px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#FDF4E2', color: '#946200' }}>
                  Ready for Collection
                </span>
              </div>
            </div>

            <p style={{ fontSize: '13px', color: '#68766E', lineHeight: 1.5, marginBottom: '24px' }}>
              Scan your Volunteer QR code at the Hub Self-Service Kiosk to unlock the locker shelf and take custody of this batch.
            </p>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                alert('Collection started! Physical locker unlocked at Point 04.');
                setCollectionModalOpen(false);
              }}
              style={{ borderRadius: '9999px', height: '48px', backgroundColor: '#214B3D', fontWeight: 700 }}
            >
              Start Collection
            </Button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SCREEN 15: Distribution Progress Flow Modal                     */}
      {/* ============================================================== */}
      {distributionModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(38, 55, 47, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '24px',
              padding: '32px',
              maxWidth: '520px',
              width: '100%',
              boxShadow: '0 20px 40px rgba(0,0,0,0.15)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '20px' }}>🚚</span>
                <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#26372F', margin: 0 }}>
                  Distribution Progress
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDistributionModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '18px', color: '#68766E', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {/* Stepper matching Showcase Screen 15: JANASEVA -> IN TRANSIT -> DISTRIBUTED */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', padding: '0 10px' }}>
              {['JANASEVA', 'IN TRANSIT', 'DISTRIBUTED'].map((stage, idx) => {
                const isCurrent = distributionStage === stage;
                const isPast = (stage === 'JANASEVA' && (distributionStage === 'IN TRANSIT' || distributionStage === 'DISTRIBUTED')) ||
                  (stage === 'IN TRANSIT' && distributionStage === 'DISTRIBUTED');
                return (
                  <div key={stage} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        backgroundColor: isPast ? '#214B3D' : isCurrent ? '#214B3D' : '#E1E7E2',
                        color: isPast || isCurrent ? '#FFFFFF' : '#68766E',
                        fontSize: '12px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {isPast ? <Check size={16} /> : idx + 1}
                    </div>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: isCurrent ? '#214B3D' : '#68766E' }}>
                      {stage}
                    </span>
                  </div>
                );
              })}
            </div>

            <div style={{ padding: '16px', borderRadius: '16px', backgroundColor: '#F3F6F2', border: '1px solid #E1E7E2', marginBottom: '24px' }}>
              <div style={{ fontSize: '13px', color: '#68766E', marginBottom: '6px' }}>
                <strong>Resource:</strong> Food • 5 portions
              </div>
              <div style={{ fontSize: '13px', color: '#68766E', marginBottom: '6px' }}>
                <strong>Destination:</strong> Community Center
              </div>
              <div style={{ fontSize: '13px', color: '#68766E' }}>
                <strong>Recipient / Organization:</strong> Selected community outreach center
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  setDistributionModalOpen(false);
                  setProofModalOpen(true);
                }}
                style={{ flex: 1, borderRadius: '9999px', fontSize: '14px' }}
              >
                Upload Proof
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={() => {
                  setDistributionStage('DISTRIBUTED');
                  alert('Distribution confirmed completed!');
                  setDistributionModalOpen(false);
                }}
                style={{ flex: 1, borderRadius: '9999px', fontSize: '14px', backgroundColor: '#214B3D' }}
              >
                Complete Distribution
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SCREEN 16: Proof Upload Modal                                   */}
      {/* ============================================================== */}
      {proofModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '24px',
              padding: '32px',
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 20px 40px rgba(0,0,0,0.15)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '20px' }}>📸</span>
                <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#1F2937', margin: 0 }}>
                  Distribution Proof
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setProofModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '18px', color: '#68766E', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {/* Upload Area matching Showcase Screen 16 */}
            <div
              onClick={() => setProofUploaded(true)}
              style={{
                border: '2px dashed #214B3D',
                borderRadius: '16px',
                backgroundColor: proofUploaded ? '#D7E3DA' : '#F3F6F2',
                padding: '32px 20px',
                textAlign: 'center',
                cursor: 'pointer',
                marginBottom: '20px',
                transition: 'all 0.15s ease'
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  backgroundColor: '#FFFFFF',
                  color: '#214B3D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 12px',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                }}
              >
                {proofUploaded ? <Check size={24} color="#2F6B48" /> : <Camera size={24} />}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#26372F' }}>
                {proofUploaded ? 'Handover_Photo_Proof.jpg attached' : 'Upload Proof Image (JPG / PNG)'}
              </div>
              <div style={{ fontSize: '11px', color: '#68766E', marginTop: '4px' }}>
                {proofUploaded ? '✓ Verified file ready for audit ledger' : 'Click to select verified handover photo'}
              </div>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '13px', fontWeight: 700, color: '#26372F', display: 'block', marginBottom: '8px' }}>
                Optional Comment / Note
              </label>
              <input
                type="text"
                placeholder="Add optional handover note..."
                value={proofComments}
                onChange={(e) => setProofComments(e.target.value)}
                style={{
                  width: '100%',
                  height: '42px',
                  borderRadius: '12px',
                  border: '1px solid #E1E7E2',
                  padding: '0 14px',
                  fontSize: '13px',
                  color: '#26372F',
                  outline: 'none'
                }}
              />
            </div>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                alert('Distribution proof submitted to audit ledger!');
                setProofModalOpen(false);
              }}
              style={{ borderRadius: '9999px', height: '48px', backgroundColor: '#214B3D', fontWeight: 700 }}
            >
              Submit Proof
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyActivitiesPage;
