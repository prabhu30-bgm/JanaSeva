import React, { useState, useEffect } from 'react';
import {
  Settings,
  ShieldCheck,
  MapPin,
  Clock,
  KeyRound,
  Radio,
  Save,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  RotateCw,
  Building2,
  Sliders
} from 'lucide-react';
import apiClient from '../../services/api';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    geofenceRadiusKm: 3.0,
    maxActiveReservations: 3,
    reservationHoldHours: 24,
    otpExpiryMinutes: 10,
    openHours: '08:00 AM',
    closeHours: '08:00 PM',
    maintenanceMode: false,
    publicStatsEnabled: true,
    socketSyncEnabled: true
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function loadSettings() {
      try {
        const res = await apiClient.get('/admin/settings');
        const remote = res.data?.data?.settings;
        if (mounted && remote) {
          setSettings((prev) => ({
            ...prev,
            geofenceRadiusKm: remote.geofenceRadiusKm ?? prev.geofenceRadiusKm,
            maxActiveReservations: remote.maxActiveReservations ?? prev.maxActiveReservations,
            reservationHoldHours: remote.reservationHoldHours ?? prev.reservationHoldHours,
            otpExpiryMinutes: remote.otpExpiryMinutes ?? prev.otpExpiryMinutes,
            openHours: remote.openHours ?? prev.openHours,
            closeHours: remote.closeHours ?? prev.closeHours,
            maintenanceMode: remote.maintenanceMode ?? prev.maintenanceMode,
            publicStatsEnabled: remote.publicStatsEnabled ?? prev.publicStatsEnabled,
            socketSyncEnabled: remote.socketSyncEnabled ?? prev.socketSyncEnabled
          }));
        }
      } catch (err) {
        if (mounted) {
          setSaveError(err.response?.data?.message || 'Failed to load persisted system settings.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadSettings();
    return () => { mounted = false; };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    setSaveError('');

    try {
      const res = await apiClient.put('/admin/settings', settings);
      const updated = res.data?.data?.settings;
      if (updated) {
        setSettings((prev) => ({ ...prev, ...updated }));
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Failed to save system settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            System Settings & Feature Flags
          </h1>
          <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
            Configure global geofencing boundaries, locker reservation timeouts, and governance controls.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#214B3D',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: '9999px',
            padding: '10px 22px',
            fontSize: '14px',
            fontWeight: 600,
            cursor: saving ? 'not-allowed' : 'pointer',
            boxShadow: '0 2px 6px rgba(33, 75, 61, 0.25)',
            transition: 'all 0.15s ease'
          }}
        >
          {saving ? <RotateCw size={16} className="animate-spin" /> : <Save size={16} />}
          <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
        </button>
      </div>

      {saveError && (
        <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', padding: '12px 18px', borderRadius: '12px', fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={16} />
          <span>{saveError}</span>
        </div>
      )}

      {saveSuccess && (
        <div style={{ backgroundColor: '#D7E3DA', color: '#214B3D', padding: '12px 18px', borderRadius: '12px', fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={16} />
          <span>Platform configuration successfully saved and synchronized across all JanaSeva Points.</span>
        </div>
      )}

      {/* Settings Form */}
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Section 1: Geospatial & Discovery Boundaries */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E1E7E2',
            padding: '24px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#D7E3DA', color: '#214B3D', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MapPin size={18} />
            </div>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#26372F', margin: 0 }}>
                Geospatial Discovery & Proximity Bounds
              </h2>
              <p style={{ fontSize: '13px', color: '#68766E', margin: 0 }}>
                Controls maximum distance for volunteer resource reservation and kiosk handovers.
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '6px' }}>
                Zonal Discovery Radius (km)
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="25"
                value={settings.geofenceRadiusKm}
                onChange={(e) => setSettings({ ...settings, geofenceRadiusKm: Number(e.target.value) })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #E1E7E2',
                  fontSize: '14px',
                  color: '#26372F',
                  boxSizing: 'border-box'
                }}
              />
              <span style={{ fontSize: '12px', color: '#68766E', marginTop: '4px', display: 'block' }}>
                Strict 3.0 km default ensures localized distribution without excessive travel.
              </span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '6px' }}>
                Max Active Reservations per Volunteer
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={settings.maxActiveReservations}
                onChange={(e) => setSettings({ ...settings, maxActiveReservations: Number(e.target.value) })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #E1E7E2',
                  fontSize: '14px',
                  color: '#26372F',
                  boxSizing: 'border-box'
                }}
              />
              <span style={{ fontSize: '12px', color: '#68766E', marginTop: '4px', display: 'block' }}>
                Prevents resource hoarding and ensures balanced community access.
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Locker Timers & Reservation Expiry */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E1E7E2',
            padding: '24px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#FDF4E2', color: '#946200', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={18} />
            </div>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#26372F', margin: 0 }}>
                Reservation Lifecycles & Hub Hours
              </h2>
              <p style={{ fontSize: '13px', color: '#68766E', margin: 0 }}>
                Set automatic locker unlock timeouts, operating shifts, and OTP duration.
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '6px' }}>
                Reservation Hold Window (Hours)
              </label>
              <input
                type="number"
                min="1"
                max="72"
                value={settings.reservationHoldHours}
                onChange={(e) => setSettings({ ...settings, reservationHoldHours: Number(e.target.value) })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #E1E7E2',
                  fontSize: '14px',
                  color: '#26372F',
                  boxSizing: 'border-box'
                }}
              />
              <span style={{ fontSize: '12px', color: '#68766E', marginTop: '4px', display: 'block' }}>
                Auto-releases reserved stock back to Hub inventory after 24 hours.
              </span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '6px' }}>
                Security OTP Validity (Minutes)
              </label>
              <input
                type="number"
                min="2"
                max="60"
                value={settings.otpExpiryMinutes}
                onChange={(e) => setSettings({ ...settings, otpExpiryMinutes: Number(e.target.value) })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #E1E7E2',
                  fontSize: '14px',
                  color: '#26372F',
                  boxSizing: 'border-box'
                }}
              />
              <span style={{ fontSize: '12px', color: '#68766E', marginTop: '4px', display: 'block' }}>
                6-digit contact verification code expiration threshold.
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Feature Flags & Maintenance */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E1E7E2',
            padding: '24px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#E2EDE6', color: '#2F6B48', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sliders size={18} />
            </div>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#26372F', margin: 0 }}>
                Platform Feature Flags & Synchronization
              </h2>
              <p style={{ fontSize: '13px', color: '#68766E', margin: 0 }}>
                Live WebSocket streaming, landing page transparency metrics, and service status.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #F3F6F2' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#26372F' }}>Public Impact Metrics Broadcast</div>
                <div style={{ fontSize: '12px', color: '#68766E' }}>Show live available stock and point counts on public landing page.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.publicStatsEnabled}
                onChange={(e) => setSettings({ ...settings, publicStatsEnabled: e.target.checked })}
                style={{ width: '18px', height: '18px', accentColor: '#214B3D', cursor: 'pointer' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #F3F6F2' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#26372F' }}>Real-time WebSocket Synchronization</div>
                <div style={{ fontSize: '12px', color: '#68766E' }}>Push instantaneous inventory level changes to kiosks and dashboards.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.socketSyncEnabled}
                onChange={(e) => setSettings({ ...settings, socketSyncEnabled: e.target.checked })}
                style={{ width: '18px', height: '18px', accentColor: '#214B3D', cursor: 'pointer' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#26372F' }}>Platform Maintenance Mode</div>
                <div style={{ fontSize: '12px', color: '#68766E' }}>Restrict volunteer intake and reservations during municipal audit cycles.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.maintenanceMode}
                onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                style={{ width: '18px', height: '18px', accentColor: '#B42332', cursor: 'pointer' }}
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export default AdminSettingsPage;
