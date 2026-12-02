import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  X,
  User,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { apiClient } from '../../services/api';

export function ApprovalsPage() {
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [assigningRequest, setAssigningRequest] = useState(null);
  const [assignedVolunteer, setAssignedVolunteer] = useState('');
  const [volunteers, setVolunteers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      // Fetch users for volunteer assignment
      try {
        const usersRes = await apiClient.get('/admin/users');
        const vols = (usersRes.data?.data?.users || []).filter((u) => u.role === 'volunteer');
        setVolunteers(vols);
        if (vols.length > 0) setAssignedVolunteer(vols[0].name);
      } catch (e) {
        setVolunteers([]);
      }

      // Fetch pending distributions or requests
      try {
        const distRes = await apiClient.get('/volunteers/distributions');
        const rawDists = distRes.data?.data?.distributions || [];
        const mapped = rawDists.map((d) => ({
          id: d.distributionId || d._id,
          resource: d.itemName || d.itemDescription || `${d.quantityDistributed || d.quantity || 1} ${d.unit || 'units'} of ${d.category}`,
          volunteer: d.volunteerName || 'Unassigned',
          target: d.location || d.beneficiaryGroup || 'Community Outreach',
          hub: d.hubId || 'Hub',
          quantity: `${d.quantityDistributed || d.quantity || 1} ${d.unit || 'units'}`,
          status: d.status === 'verified' || d.status === 'completed' ? 'Done' : d.status === 'active' ? 'Active' : 'Done',
          timestamp: d.distributedAt || d.createdAt ? new Date(d.distributedAt || d.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'Recent'
        }));
        setRequests(mapped);
      } catch (e) {
        setRequests([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const tabs = ['All', 'Pending', 'Active', 'Done'];

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!assigningRequest) return;

    setRequests((prev) =>
      prev.map((r) => {
        if (r.id === assigningRequest.id) {
          return {
            ...r,
            volunteer: assignedVolunteer,
            status: 'Active'
          };
        }
        return r;
      })
    );
    setNotice(`Request #${assigningRequest.id} assigned to ${assignedVolunteer}.`);
    setAssigningRequest(null);
  };

  const handleApprove = (req) => {
    setRequests((prev) =>
      prev.map((r) => (r.id === req.id ? { ...r, status: 'Done' } : r))
    );
    setNotice(`Request #${req.id} approved and closed.`);
  };

  const filteredRequests = requests.filter((req) => {
    const matchesTab =
      activeTab === 'All' || req.status.toLowerCase() === activeTab.toLowerCase();
    const matchesSearch =
      req.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.resource.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.volunteer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.target.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const pendingCount = requests.filter((r) => r.status === 'Pending').length;
  const activeCount = requests.filter((r) => r.status === 'Active').length;
  const doneCount = requests.filter((r) => r.status === 'Done').length;

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* 1. Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Requests & Distribution Approvals
          </h1>
          <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
            Operational intake oversight, large allocation approval, and volunteer dispatch verification.
          </p>
        </div>

        <button
          onClick={loadData}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: '#FFFFFF',
            color: '#214B3D',
            border: '1px solid #E1E7E2',
            padding: '8px 16px',
            borderRadius: '9999px',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {notice && (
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
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#15803D' }}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* 2. KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E1E7E2', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total In Queue</div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', marginTop: '4px' }}>{requests.length}</div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>All-time distribution passes</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E1E7E2', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#946200', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pending Review</div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: pendingCount > 0 ? '#946200' : '#15803D', marginTop: '4px' }}>{pendingCount}</div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Awaiting admin approval</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E1E7E2', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#15803D', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Completed Dispatches</div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#15803D', marginTop: '4px' }}>{doneCount}</div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Verified community handovers</div>
        </div>
      </div>

      {/* 3. Filter and Search Bar */}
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
          border: '1px solid #E1E7E2'
        }}
      >
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', overflowX: 'auto' }}>
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '8px 16px',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: activeTab === tab ? '#214B3D' : '#F3F6F2',
                color: activeTab === tab ? '#FFFFFF' : '#68766E',
                transition: 'all 0.15s ease'
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', width: '280px' }}>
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
            placeholder="Search by ID, resource, volunteer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 14px 8px 40px',
              borderRadius: '9999px',
              border: '1px solid #E1E7E2',
              backgroundColor: '#F3F6F2',
              fontSize: '13px',
              color: '#26372F',
              outline: 'none'
            }}
          />
        </div>
      </div>

      {/* 4. Requests Table */}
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
                Request Code
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Resource & Quantity
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Volunteer & Hub
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Status
              </th>
              <th style={{ padding: '14px 20px', fontSize: '12px', fontWeight: 700, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredRequests.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '64px 20px', textAlign: 'center' }}>
                  <div style={{ maxWidth: '420px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        backgroundColor: '#DCFCE7',
                        color: '#15803D',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <CheckCircle2 size={28} />
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: '#26372F' }}>
                      {searchQuery || activeTab !== 'All' ? 'No Matching Requests' : 'Zero Pending Backlog'}
                    </div>
                    <p style={{ fontSize: '13px', color: '#68766E', margin: 0, lineHeight: 1.5 }}>
                      {searchQuery || activeTab !== 'All'
                        ? 'No requests match the selected search or filter status.'
                        : 'All volunteer allocations, resource pledges, and distribution passes are currently up to date.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredRequests.map((req, idx) => (
                <tr
                  key={req.id}
                  style={{
                    borderBottom: idx === filteredRequests.length - 1 ? 'none' : '1px solid #E1E7E2',
                    transition: 'background-color 0.15s ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F3F6F2')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '13px', color: '#214B3D' }}>
                      #{req.id}
                    </div>
                    <div style={{ fontSize: '11px', color: '#68766E' }}>{req.timestamp}</div>
                  </td>

                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#26372F' }}>{req.resource}</div>
                    <div style={{ fontSize: '12px', color: '#68766E' }}>Qty: {req.quantity} • Target: {req.target}</div>
                  </td>

                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#26372F' }}>{req.volunteer}</div>
                    <div style={{ fontSize: '12px', color: '#68766E' }}>Point: {req.hub}</div>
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
                        backgroundColor:
                          req.status === 'Done' ? '#DCFCE7' : req.status === 'Active' ? '#E8F5EC' : '#FEF3C7',
                        color:
                          req.status === 'Done' ? '#15803D' : req.status === 'Active' ? '#214B3D' : '#946200'
                      }}
                    >
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor:
                            req.status === 'Done' ? '#15803D' : req.status === 'Active' ? '#214B3D' : '#946200'
                        }}
                      />
                      {req.status}
                    </span>
                  </td>

                  <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '8px' }}>
                      {req.status === 'Pending' && (
                        <button
                          onClick={() => handleApprove(req)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: '#214B3D',
                            color: '#FFFFFF',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          Approve
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedRequest(req)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: '1px solid #E1E7E2',
                          backgroundColor: '#FFFFFF',
                          color: '#26372F',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Inspect
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Inspect Detail Modal */}
      {selectedRequest && (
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
              maxWidth: '460px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#26372F' }}>
                Request Details #{selectedRequest.id}
              </h3>
              <button
                onClick={() => setSelectedRequest(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#68766E' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px', marginBottom: '24px' }}>
              <div>
                <span style={{ color: '#68766E' }}>Resource: </span>
                <strong style={{ color: '#26372F' }}>{selectedRequest.resource}</strong>
              </div>
              <div>
                <span style={{ color: '#68766E' }}>Volunteer: </span>
                <strong style={{ color: '#26372F' }}>{selectedRequest.volunteer}</strong>
              </div>
              <div>
                <span style={{ color: '#68766E' }}>Point Location: </span>
                <strong style={{ color: '#26372F' }}>{selectedRequest.hub}</strong>
              </div>
              <div>
                <span style={{ color: '#68766E' }}>Status: </span>
                <strong style={{ color: '#214B3D' }}>{selectedRequest.status}</strong>
              </div>
            </div>

            <button
              onClick={() => setSelectedRequest(null)}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#214B3D',
                color: '#FFFFFF',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ApprovalsPage;
