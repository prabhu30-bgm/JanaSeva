import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Award,
  Trash2,
  ShieldAlert,
  UserCheck,
  UserX,
  Mail,
  Phone,
  Calendar,
  MapPin,
  RefreshCw,
  X,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { apiClient } from '../../services/api';

export function UsersPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedUser, setSelectedUser] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [actionNotice, setActionNotice] = useState(null);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/admin/users');
      const rawUsers = res.data?.data?.users || [];
      const communityUsers = rawUsers
        .filter((u) => u.role !== 'admin' && u.role !== 'super_admin')
        .map((u) => ({
          id: u._id,
          volunteerId: u.volunteerId || u._id,
          name: u.name,
          email: u.email,
          phone: u.phone || '+91 98450 00000',
          points: u.points || 0,
          level: u.level || 'Community Volunteer',
          status: u.status === 'active' ? 'Active' : u.status === 'suspended' ? 'Suspended' : 'Inactive',
          hub: u.assignedHubs?.[0] || 'Community Network',
          avatarBg: '#214B3D',
          joined: u.createdAt
            ? new Date(u.createdAt).toLocaleDateString([], { month: 'short', year: 'numeric' })
            : '2026'
        }));
      setUsers(communityUsers);
    } catch (e) {
      console.warn('Could not load community users from backend:', e);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleToggleStatus = async (user) => {
    const newStatus = user.status === 'Active' ? 'suspended' : 'active';
    const confirmMsg =
      newStatus === 'suspended'
        ? `Are you sure you want to suspend user "${user.name}"? They will lose portal access.`
        : `Reinstate and activate user "${user.name}"?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      setActionLoading(true);
      await apiClient.patch(`/admin/users/${user.id}/status`, {
        status: newStatus,
        reason: newStatus === 'suspended' ? 'Suspended by Administrator' : 'Reinstated by Administrator'
      });

      setActionNotice(`User "${user.name}" has been ${newStatus === 'suspended' ? 'suspended' : 'reinstated'}.`);
      await loadUsers();
      if (selectedUser?.id === user.id) {
        setShowDetailModal(false);
      }
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to update user status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently remove user "${user.name}" (${user.email})? This action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setActionLoading(true);
      await apiClient.delete(`/admin/users/${user.id}`);
      setActionNotice(`User "${user.name}" was permanently removed.`);
      await loadUsers();
      if (selectedUser?.id === user.id) {
        setShowDetailModal(false);
      }
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to remove user.');
    } finally {
      setActionLoading(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.volunteerId.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      filterStatus === 'all' || u.status.toLowerCase() === filterStatus.toLowerCase();
    return matchesSearch && matchesFilter;
  });

  const activeCount = users.filter((u) => u.status === 'Active').length;
  const suspendedCount = users.filter((u) => u.status === 'Suspended').length;

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* 1. Header & Summary Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text-primary, #26372F)', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Community Users & Volunteers
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--color-text-secondary, #68766E)', margin: 0 }}>
            Authoritative user registry. Review volunteer standing, account activity, and permissions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={loadUsers}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#FFFFFF',
              color: 'var(--color-primary, #214B3D)',
              border: '1px solid var(--color-border, #E1E7E2)',
              padding: '8px 16px',
              borderRadius: '9999px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh List</span>
          </button>
        </div>
      </div>

      {actionNotice && (
        <div
          style={{
            backgroundColor: '#DCFCE7',
            border: '1px solid #86EFAC',
            color: '#15803D',
            padding: '12px 18px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '13px',
            fontWeight: 500
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={16} />
            <span>{actionNotice}</span>
          </div>
          <button onClick={() => setActionNotice(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#15803D' }}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* 2. Top Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E1E7E2', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Volunteers</div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', marginTop: '4px' }}>{users.length}</div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Registered community network</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E1E7E2', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#15803D', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Standing</div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#15803D', marginTop: '4px' }}>{activeCount}</div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Full portal access enabled</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E1E7E2', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#B42332', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Suspended Accounts</div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: suspendedCount > 0 ? '#B42332' : '#68766E', marginTop: '4px' }}>{suspendedCount}</div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Locked from terminal & portal</div>
        </div>
      </div>

      {/* 3. Search & Filters Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          flexWrap: 'wrap',
          backgroundColor: '#FFFFFF',
          padding: '16px 20px',
          borderRadius: '16px',
          border: '1px solid #E1E7E2',
          boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
        }}
      >
        <div style={{ position: 'relative', flex: '1', minWidth: '260px' }}>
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
            placeholder="Search volunteers by name, email, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 14px 10px 42px',
              borderRadius: '9999px',
              border: '1px solid #E1E7E2',
              backgroundColor: '#F3F6F2',
              fontSize: '14px',
              color: '#26372F',
              outline: 'none'
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          {['all', 'active', 'suspended'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              style={{
                padding: '8px 16px',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: filterStatus === status ? '#214B3D' : '#F3F6F2',
                color: filterStatus === status ? '#FFFFFF' : '#68766E',
                textTransform: 'capitalize',
                transition: 'all 0.15s ease'
              }}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Users Table */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E1E7E2',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #E1E7E2', backgroundColor: '#F3F6F2' }}>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Volunteer
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Contact
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Standing & Points
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Status
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '64px 20px', textAlign: 'center' }}>
                  <div style={{ maxWidth: '420px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        backgroundColor: '#D7E3DA',
                        color: '#214B3D',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Users size={28} />
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: '#26372F' }}>
                      {searchQuery || filterStatus !== 'all' ? 'No Matching Users Found' : 'No Volunteers Registered Yet'}
                    </div>
                    <p style={{ fontSize: '13px', color: '#68766E', margin: 0, lineHeight: 1.5 }}>
                      {searchQuery || filterStatus !== 'all'
                        ? 'Try adjusting your search criteria or resetting the status filters.'
                        : 'When new volunteers register through the portal, their records will appear here for governance.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredUsers.map((u, idx) => (
                <tr
                  key={u.id}
                  style={{
                    borderBottom: idx === filteredUsers.length - 1 ? 'none' : '1px solid #E1E7E2',
                    transition: 'background-color 0.15s ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F3F6F2')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '50%',
                          backgroundColor: '#D7E3DA',
                          color: '#214B3D',
                          fontWeight: 700,
                          fontSize: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        {u.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '14px', color: '#26372F' }}>{u.name}</div>
                        <div style={{ fontSize: '12px', color: '#68766E', fontFamily: 'monospace' }}>ID: {u.volunteerId}</div>
                      </div>
                    </div>
                  </td>

                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ fontSize: '13px', color: '#26372F' }}>{u.email}</div>
                    <div style={{ fontSize: '12px', color: '#68766E' }}>{u.phone}</div>
                  </td>

                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#214B3D' }}>{u.points} Points</div>
                    <div style={{ fontSize: '12px', color: '#68766E' }}>{u.level}</div>
                  </td>

                  <td style={{ padding: '16px 20px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 10px',
                        borderRadius: '9999px',
                        fontSize: '12px',
                        fontWeight: 600,
                        backgroundColor: u.status === 'Active' ? '#DCFCE7' : '#FEE2E2',
                        color: u.status === 'Active' ? '#15803D' : '#B91C1C'
                      }}
                    >
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: u.status === 'Active' ? '#15803D' : '#B91C1C'
                        }}
                      />
                      {u.status}
                    </span>
                  </td>

                  <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '8px' }}>
                      <button
                        onClick={() => handleToggleStatus(u)}
                        disabled={actionLoading}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: '1px solid #E1E7E2',
                          backgroundColor: '#FFFFFF',
                          color: u.status === 'Active' ? '#946200' : '#15803D',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        {u.status === 'Active' ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        onClick={() => handleDeleteUser(u)}
                        disabled={actionLoading}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '8px',
                          border: '1px solid #FEE2E2',
                          backgroundColor: '#FEF2F2',
                          color: '#B91C1C',
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                        title="Delete User"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default UsersPage;
