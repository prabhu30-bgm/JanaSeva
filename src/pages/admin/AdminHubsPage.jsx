import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Search,
  Phone,
  User,
  Package,
  X,
  Navigation,
  Compass,
  Building,
  Plus,
  Clock,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import apiClient from '../../services/api';

export function HubsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [points, setPoints] = useState([]);
  const [selectedPointId, setSelectedPointId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  // New Hub Form State
  const [newHub, setNewHub] = useState({
    hubId: '',
    name: '',
    locality: '',
    address: '',
    coordinatorName: '',
    contactPhone: '',
    capacity: 500,
    openHours: '08:00 AM',
    closeHours: '08:00 PM',
    lat: 12.9716,
    lng: 77.6412
  });

  // Edit Hub Form State
  const [editHub, setEditHub] = useState({
    id: '',
    name: '',
    locality: '',
    address: '',
    coordinatorName: '',
    contactPhone: '',
    capacity: 500,
    operatingStatus: 'active',
    operatingHours: '08:00 AM - 08:00 PM'
  });

  const loadHubs = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/hubs');
      const rawHubs = res.data?.data?.hubs || [];
      if (rawHubs.length > 0) {
        const formatted = rawHubs.map((h, idx) => {
          const isActive = (h.operatingStatus || 'active').toLowerCase() === 'active';
          return {
            id: h.hubId,
            code: h.hubId || `Point ${idx + 1}`,
            name: h.name,
            address: h.address,
            locality: h.locality || '',
            lat: h.location?.coordinates?.[1] || h.lat || 12.9716,
            lng: h.location?.coordinates?.[0] || h.lng || 77.5946,
            mapX: 35 + ((idx % 3) * 25),
            mapY: 30 + ((idx % 3) * 22),
            status: isActive ? 'Active' : 'Inactive',
            operatingStatus: h.operatingStatus || 'active',
            capacityPct: h.capacity ? Math.min(100, Math.round(((h.currentOccupancy || 0) / h.capacity) * 100)) : 0,
            capacity: h.capacity || 500,
            currentOccupancy: h.currentOccupancy || 0,
            resourcesCount: h.currentOccupancy || 0,
            coordinator: h.coordinatorName || 'JanaSeva Operations Team',
            phone: h.contactPhone || '+91 80 2553 0001',
            hours: typeof h.operatingHours === 'string' ? h.operatingHours : `${h.operatingHours?.open || '08:00 AM'} – ${h.operatingHours?.close || '08:00 PM'}`,
            categories: h.categories || ['Food', 'Cloth', 'Books', 'Other']
          };
        });
        setPoints(formatted);
        setSelectedPointId((prev) => (prev && formatted.some((p) => p.id === prev) ? prev : formatted[0].id));
        return;
      }
      setPoints([]);
      setSelectedPointId(null);
    } catch (e) {
      console.warn('Could not load hubs:', e);
      setPoints([]);
      setSelectedPointId(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHubs();
  }, []);

  const selectedPoint = points.find((p) => p.id === selectedPointId) || points[0] || null;

  const filteredPoints = points.filter(
    (p) =>
      p.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.locality.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Open Edit Modal with selected point data
  const handleOpenEdit = () => {
    if (!selectedPoint) return;
    setEditHub({
      id: selectedPoint.id,
      name: selectedPoint.name,
      locality: selectedPoint.locality,
      address: selectedPoint.address,
      coordinatorName: selectedPoint.coordinator,
      contactPhone: selectedPoint.phone,
      capacity: selectedPoint.capacity,
      operatingStatus: selectedPoint.operatingStatus || 'active',
      operatingHours: selectedPoint.hours
    });
    setModalError('');
    setShowEditModal(true);
  };

  // Submit Edit Hub
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editHub.name || !editHub.address) {
      setModalError('Hub name and physical address are required.');
      return;
    }

    try {
      setSubmitting(true);
      setModalError('');
      await apiClient.patch(`/hubs/${editHub.id}`, {
        name: editHub.name.trim(),
        locality: editHub.locality.trim(),
        address: editHub.address.trim(),
        coordinatorName: editHub.coordinatorName.trim(),
        contactPhone: editHub.contactPhone.trim(),
        capacity: Number(editHub.capacity) || 500,
        operatingStatus: editHub.operatingStatus,
        operatingHours: editHub.operatingHours
      });

      setShowEditModal(false);
      setActionSuccess(`Hub "${editHub.name}" updated successfully.`);
      setTimeout(() => setActionSuccess(''), 4000);
      await loadHubs();
    } catch (err) {
      setModalError(err.response?.data?.error?.message || 'Failed to update hub. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Hub
  const handleDeleteHub = async () => {
    if (!selectedPoint) return;
    if (!window.confirm(`Are you sure you want to delete Hub "${selectedPoint.name}" (${selectedPoint.id})?`)) {
      return;
    }

    try {
      setSubmitting(true);
      await apiClient.delete(`/hubs/${selectedPoint.id}`);
      setShowEditModal(false);
      setActionSuccess(`Hub "${selectedPoint.name}" removed successfully.`);
      setTimeout(() => setActionSuccess(''), 4000);
      await loadHubs();
    } catch (err) {
      setModalError(err.response?.data?.error?.message || 'Failed to delete hub.');
    } finally {
      setSubmitting(false);
    }
  };

  // Create New Hub
  const handleCreateHub = async (e) => {
    e.preventDefault();
    if (!newHub.name || !newHub.address) {
      setModalError('Hub name and address are required.');
      return;
    }

    try {
      setSubmitting(true);
      setModalError('');
      const autoCode = newHub.hubId?.trim() || `HUB-${String(points.length + 1).padStart(2, '0')}`;
      await apiClient.post('/hubs', {
        hubId: autoCode.toUpperCase(),
        name: newHub.name.trim(),
        locality: newHub.locality?.trim() || '',
        address: newHub.address.trim(),
        coordinatorName: newHub.coordinatorName?.trim() || 'JanaSeva Operations Team',
        contactPhone: newHub.contactPhone?.trim() || '+91 80 2553 0001',
        capacity: Number(newHub.capacity) || 500,
        operatingStatus: 'active',
        operatingHours: `${newHub.openHours} - ${newHub.closeHours}`,
        lat: Number(newHub.lat) || 12.9716,
        lng: Number(newHub.lng) || 77.6412
      });

      setShowAddModal(false);
      setNewHub({
        hubId: '',
        name: '',
        locality: '',
        address: '',
        coordinatorName: '',
        contactPhone: '',
        capacity: 500,
        openHours: '08:00 AM',
        closeHours: '08:00 PM',
        lat: 12.9716,
        lng: 77.6412
      });
      setActionSuccess(`New Hub "${newHub.name}" created successfully.`);
      setTimeout(() => setActionSuccess(''), 4000);
      await loadHubs();
    } catch (err) {
      setModalError(err.response?.data?.error?.message || 'Failed to create hub. Check your inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            JanaSeva Points & Hubs
          </h1>
          <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
            Operational intake hubs, capacity limits, and geographic distribution network.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Search */}
          <div style={{ position: 'relative', width: '240px' }}>
            <Search
              size={18}
              style={{
                position: 'absolute',
                left: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#68766E'
              }}
            />
            <input
              type="text"
              placeholder="Search points..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 14px 9px 40px',
                borderRadius: '9999px',
                border: '1px solid #E1E7E2',
                backgroundColor: '#FFFFFF',
                fontSize: '14px',
                color: '#26372F',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>

          {/* Add Hub Button */}
          <button
            onClick={() => {
              setModalError('');
              setNewHub((prev) => ({
                ...prev,
                hubId: `HUB-${String(points.length + 1).padStart(2, '0')}`
              }));
              setShowAddModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#214B3D',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '9999px',
              padding: '10px 20px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(33, 75, 61, 0.25)',
              transition: 'all 0.15s ease'
            }}
          >
            <Plus size={16} />
            <span>Add JanaSeva Hub</span>
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div
          style={{
            backgroundColor: '#DCFCE7',
            border: '1px solid #86EFAC',
            color: '#166534',
            padding: '12px 18px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <CheckCircle2 size={18} color="#15803D" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Main Split Layout */}
      <div className="admin-hubs-grid" style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '20px' }}>
        {/* Left Side: Interactive Map */}
        <div
          style={{
            backgroundColor: '#F3F6F2',
            borderRadius: '20px',
            border: '1px solid #E1E7E2',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '520px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {/* Vector Map Background */}
          <svg
            viewBox="0 0 800 600"
            style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }}
            preserveAspectRatio="xMidYMid slice"
          >
            <rect width="800" height="600" fill="#F3F6F2" />
            <path d="M 100 80 Q 220 50 280 140 T 180 280 Q 80 220 100 80 Z" fill="#D7E3DA" opacity="0.8" />
            <path d="M 520 280 Q 640 240 700 340 T 600 480 Q 480 440 520 280 Z" fill="#D7E3DA" opacity="0.8" />
            <path d="M 0 350 Q 200 320 400 380 T 800 360" fill="none" stroke="#FFFFFF" strokeWidth="8" />
            <path d="M 450 0 Q 480 200 420 400 T 500 600" fill="none" stroke="#FFFFFF" strokeWidth="6" />
          </svg>

          {/* Compass Rose */}
          <div
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              backgroundColor: '#FFFFFF',
              borderRadius: '50%',
              width: '42px',
              height: '42px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
              color: '#214B3D',
              zIndex: 10
            }}
          >
            <Compass size={22} />
          </div>

          {/* Map Badge Indicator */}
          <div
            style={{
              position: 'absolute',
              top: '20px',
              left: '20px',
              backgroundColor: '#FFFFFF',
              borderRadius: '9999px',
              padding: '6px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              fontSize: '12px',
              fontWeight: 700,
              color: '#214B3D',
              zIndex: 10
            }}
          >
            <Navigation size={14} />
            <span>Interactive Point Network • {points.length} Registered Hubs</span>
          </div>

          {/* Empty State when 0 Hubs */}
          {points.length === 0 ? (
            <div
              style={{
                position: 'relative',
                zIndex: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                padding: '40px',
                textAlign: 'center'
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#FFFFFF',
                  color: '#214B3D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '16px',
                  boxShadow: '0 4px 12px rgba(33, 75, 61, 0.15)'
                }}
              >
                <MapPin size={32} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0' }}>
                No JanaSeva Hubs Registered Yet
              </h3>
              <p style={{ fontSize: '14px', color: '#68766E', maxWidth: '380px', margin: '0 0 20px 0', lineHeight: 1.5 }}>
                There are currently no active community hubs. As the administrator, add and configure your initial JanaSeva points in Bangalore.
              </p>
              <button
                onClick={() => {
                  setModalError('');
                  setShowAddModal(true);
                }}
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
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(33, 75, 61, 0.25)'
                }}
              >
                <Plus size={16} />
                <span>Add First Hub</span>
              </button>
            </div>
          ) : (
            filteredPoints.map((pt) => {
              const isSelected = pt.id === selectedPointId;
              return (
                <div
                  key={pt.id}
                  onClick={() => setSelectedPointId(pt.id)}
                  style={{
                    position: 'absolute',
                    left: `${pt.mapX}%`,
                    top: `${pt.mapY}%`,
                    transform: 'translate(-50%, -50%)',
                    cursor: 'pointer',
                    zIndex: isSelected ? 20 : 10,
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                >
                  {isSelected && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: '-12px',
                        borderRadius: '50%',
                        backgroundColor: 'rgba(33, 75, 61, 0.25)'
                      }}
                    />
                  )}
                  <div
                    style={{
                      backgroundColor: isSelected ? '#214B3D' : '#FFFFFF',
                      color: isSelected ? '#FFFFFF' : '#214B3D',
                      borderRadius: '9999px',
                      padding: '8px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: isSelected
                        ? '0 8px 16px rgba(33, 75, 61, 0.35)'
                        : '0 4px 10px rgba(0,0,0,0.12)',
                      border: isSelected ? '2px solid #FFFFFF' : '2px solid #214B3D',
                      fontWeight: 700,
                      fontSize: '13px',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <MapPin size={16} />
                    <span>{pt.code}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Side: Point Details Inspector */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            border: '1px solid #E1E7E2',
            padding: '28px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
          }}
        >
          {selectedPoint ? (
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#26372F', margin: '0 0 20px 0' }}>
                Point Details
              </h2>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <div>
                  <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#214B3D', margin: '0 0 4px 0' }}>
                    {selectedPoint.code}
                  </h3>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#26372F' }}>
                    {selectedPoint.name}
                  </div>
                </div>

                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: selectedPoint.status === 'Active' ? '#DCFCE7' : '#FEE2E2',
                    color: selectedPoint.status === 'Active' ? '#15803D' : '#B91C1C'
                  }}
                >
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: selectedPoint.status === 'Active' ? '#15803D' : '#B91C1C'
                    }}
                  />
                  Status: {selectedPoint.status}
                </span>
              </div>

              <p style={{ fontSize: '13px', color: '#68766E', margin: '0 0 24px 0', lineHeight: 1.5 }}>
                {selectedPoint.address}
              </p>

              <div style={{ borderTop: '1px solid #E1E7E2', paddingTop: '20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                    <span style={{ fontWeight: 600, color: '#26372F' }}>Capacity Utilization</span>
                    <span style={{ fontWeight: 700, color: '#214B3D' }}>{selectedPoint.capacityPct}%</span>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: '8px',
                      backgroundColor: '#E1E7E2',
                      borderRadius: '9999px',
                      overflow: 'hidden'
                    }}
                  >
                    <div
                      style={{
                        width: `${selectedPoint.capacityPct}%`,
                        height: '100%',
                        backgroundColor: '#214B3D',
                        borderRadius: '9999px'
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '14px 16px',
                    backgroundColor: '#F3F6F2',
                    borderRadius: '12px',
                    border: '1px solid #E1E7E2'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Package size={18} color="#214B3D" />
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#26372F' }}>
                      Available Stock
                    </span>
                  </div>
                  <span style={{ fontSize: '18px', fontWeight: 800, color: '#26372F' }}>
                    {selectedPoint.resourcesCount} units
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#26372F' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <User size={15} color="#68766E" />
                    <span><strong>Coordinator:</strong> {selectedPoint.coordinator}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Phone size={15} color="#68766E" />
                    <span>{selectedPoint.phone}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Clock size={15} color="#68766E" />
                    <span>{selectedPoint.hours}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#68766E' }}>
              <Building size={36} color="#68766E" style={{ marginBottom: '12px' }} />
              <div style={{ fontWeight: 700, fontSize: '15px', color: '#26372F', marginBottom: '4px' }}>
                No Point Selected
              </div>
              <div style={{ fontSize: '13px' }}>
                Select a registered Hub to view and manage its configuration.
              </div>
            </div>
          )}

          {selectedPoint && (
            <div style={{ marginTop: '24px' }}>
              <button
                onClick={handleOpenEdit}
                style={{
                  width: '100%',
                  padding: '12px 20px',
                  borderRadius: '9999px',
                  border: 'none',
                  backgroundColor: '#214B3D',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 2px 6px rgba(33, 75, 61, 0.25)',
                  transition: 'background 0.15s ease'
                }}
              >
                <Edit2 size={16} />
                <span>Edit Point</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Edit Hub Modal */}
      {showEditModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px'
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              padding: '24px',
              maxWidth: '520px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#26372F' }}>
                Edit JanaSeva Hub ({editHub.id})
              </h3>
              <button
                onClick={() => setShowEditModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#68766E' }}
              >
                <X size={20} />
              </button>
            </div>

            {modalError && (
              <div style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', color: '#B91C1C', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Hub Name *
                </label>
                <input
                  type="text"
                  required
                  value={editHub.name}
                  onChange={(e) => setEditHub({ ...editHub, name: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Locality / Area
                </label>
                <input
                  type="text"
                  value={editHub.locality}
                  onChange={(e) => setEditHub({ ...editHub, locality: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Full Physical Address *
                </label>
                <input
                  type="text"
                  required
                  value={editHub.address}
                  onChange={(e) => setEditHub({ ...editHub, address: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Coordinator Name
                  </label>
                  <input
                    type="text"
                    value={editHub.coordinatorName}
                    onChange={(e) => setEditHub({ ...editHub, coordinatorName: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={editHub.contactPhone}
                    onChange={(e) => setEditHub({ ...editHub, contactPhone: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Operating Status
                  </label>
                  <select
                    value={editHub.operatingStatus}
                    onChange={(e) => setEditHub({ ...editHub, operatingStatus: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box',
                      backgroundColor: '#FFFFFF'
                    }}
                  >
                    <option value="active">Active (Operational)</option>
                    <option value="inactive">Inactive (Paused)</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Locker Capacity
                  </label>
                  <input
                    type="number"
                    min="50"
                    max="5000"
                    value={editHub.capacity}
                    onChange={(e) => setEditHub({ ...editHub, capacity: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Operating Hours
                </label>
                <input
                  type="text"
                  value={editHub.operatingHours}
                  onChange={(e) => setEditHub({ ...editHub, operatingHours: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                  placeholder="08:00 AM - 08:00 PM"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #E1E7E2' }}>
                <button
                  type="button"
                  onClick={handleDeleteHub}
                  disabled={submitting}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '8px',
                    border: '1px solid #FCA5A5',
                    backgroundColor: '#FEF2F2',
                    color: '#B91C1C',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Trash2 size={14} />
                  <span>Delete Hub</span>
                </button>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    style={{
                      padding: '9px 18px',
                      borderRadius: '9999px',
                      border: '1px solid #E1E7E2',
                      backgroundColor: '#FFFFFF',
                      color: '#26372F',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      padding: '9px 22px',
                      borderRadius: '9999px',
                      border: 'none',
                      backgroundColor: '#214B3D',
                      color: '#FFFFFF',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {submitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Hub Modal */}
      {showAddModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px'
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              padding: '24px',
              maxWidth: '520px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#26372F' }}>
                Add New JanaSeva Hub Point
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#68766E' }}
              >
                <X size={20} />
              </button>
            </div>

            {modalError && (
              <div style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', color: '#B91C1C', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateHub} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Hub Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HUB-03"
                    value={newHub.hubId}
                    onChange={(e) => setNewHub({ ...newHub, hubId: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Hub Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Whitefield Community Seva Hub"
                    value={newHub.name}
                    onChange={(e) => setNewHub({ ...newHub, name: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Locality / Area *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Whitefield"
                  value={newHub.locality}
                  onChange={(e) => setNewHub({ ...newHub, locality: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Full Physical Address *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ITPL Main Road, Whitefield, Bengaluru"
                  value={newHub.address}
                  onChange={(e) => setNewHub({ ...newHub, address: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Coordinator Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Suresh Gowda"
                    value={newHub.coordinatorName}
                    onChange={(e) => setNewHub({ ...newHub, coordinatorName: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    placeholder="+91 80 2841 0001"
                    value={newHub.contactPhone}
                    onChange={(e) => setNewHub({ ...newHub, contactPhone: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Locker Capacity
                  </label>
                  <input
                    type="number"
                    min="50"
                    max="5000"
                    value={newHub.capacity}
                    onChange={(e) => setNewHub({ ...newHub, capacity: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Operating Hours
                  </label>
                  <input
                    type="text"
                    value={`${newHub.openHours} - ${newHub.closeHours}`}
                    onChange={(e) => {
                      const parts = e.target.value.split('-');
                      if (parts.length === 2) {
                        setNewHub({ ...newHub, openHours: parts[0].trim(), closeHours: parts[1].trim() });
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      fontSize: '14px',
                      color: '#26372F',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    padding: '10px 18px',
                    borderRadius: '9999px',
                    border: '1px solid #E1E7E2',
                    backgroundColor: '#FFFFFF',
                    color: '#26372F',
                    fontSize: '14px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    padding: '10px 22px',
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: '#214B3D',
                    color: '#FFFFFF',
                    fontSize: '14px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {submitting ? 'Creating...' : 'Create Hub Point'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default HubsPage;
