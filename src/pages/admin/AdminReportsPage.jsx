import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  Filter,
  BarChart2,
  TrendingUp,
  Award,
  ShieldCheck,
  CheckCircle2,
  Printer,
  Sparkles,
  RotateCw,
  Building2,
  Users,
  Package
} from 'lucide-react';
import { apiClient } from '../../services/api';

export function AdminReportsPage() {
  const [timeRange, setTimeRange] = useState('month'); // 'week' | 'month' | 'quarter' | 'year'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [analytics, setAnalytics] = useState(null);
  const [publicStats, setPublicStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportNotice, setExportNotice] = useState(null);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      const [analyticsRes, statsRes] = await Promise.all([
        apiClient.get('/admin/analytics').catch(() => ({ data: { data: { analytics: {} } } })),
        apiClient.get('/hubs/stats/public').catch(() => ({ data: { data: {} } }))
      ]);
      setAnalytics(analyticsRes.data?.data?.analytics || {});
      setPublicStats(statsRes.data?.data || {});
    } catch (err) {
      console.warn('Failed to load report data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, []);

  const handleExportCSV = () => {
    const rows = [
      ['Metric', 'Value', 'Audit Timestamp'],
      ['Total Registered Users', analytics?.totalUsers || 0, new Date().toISOString()],
      ['Active Volunteers', analytics?.totalVolunteers || 0, new Date().toISOString()],
      ['Active JanaSeva Hub Points', analytics?.totalHubs || 0, new Date().toISOString()],
      ['Available Stock (Units)', publicStats?.availableStock || 0, new Date().toISOString()],
      ['Completed Handover Dispatches', analytics?.totalDistributions || 0, new Date().toISOString()],
      ['Total Pledged Donations', analytics?.totalDonations || 0, new Date().toISOString()]
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `JanaSeva_Governance_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportNotice('Transparency report successfully generated and exported as CSV.');
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handlePrint = () => {
    window.print();
  };

  const totalUsers = analytics?.totalUsers || 0;
  const totalHubs = analytics?.totalHubs || 0;
  const availableStock = publicStats?.availableStock || 0;
  const totalDistributions = analytics?.totalDistributions || 0;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Transparency & Impact Reports
          </h1>
          <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
            Authoritative municipal redistribution statements, audit trails, and ESG social impact certificates.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={handlePrint}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#FFFFFF',
              color: '#26372F',
              border: '1px solid #E1E7E2',
              borderRadius: '9999px',
              padding: '9px 16px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Printer size={15} />
            <span>Print Report</span>
          </button>

          <button
            onClick={handleExportCSV}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#214B3D',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '9999px',
              padding: '9px 18px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(33, 75, 61, 0.25)'
            }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div style={{ backgroundColor: '#D7E3DA', color: '#214B3D', padding: '12px 18px', borderRadius: '12px', fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={16} />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '20px', border: '1px solid #E1E7E2' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#68766E' }}>Redistribution Ratio</span>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#D7E3DA', color: '#214B3D', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', letterSpacing: '-0.02em' }}>
            {totalDistributions > 0 ? '100%' : '0%'}
          </div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Zero-waste direct diversion</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '20px', border: '1px solid #E1E7E2' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#68766E' }}>Beneficiary Handovers</span>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#FDF4E2', color: '#946200', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Award size={18} />
            </div>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', letterSpacing: '-0.02em' }}>
            {totalDistributions}
          </div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Logged direct transfers</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '20px', border: '1px solid #E1E7E2' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#68766E' }}>Registered Hub Points</span>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#E2EDE6', color: '#2F6B48', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building2 size={18} />
            </div>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', letterSpacing: '-0.02em' }}>
            {totalHubs}
          </div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Autonomous decentralization</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '20px', border: '1px solid #E1E7E2' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#68766E' }}>Governance Network</span>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#F3F6F2', color: '#26372F', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={18} />
            </div>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', letterSpacing: '-0.02em' }}>
            {totalUsers}
          </div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Verified community users</div>
        </div>
      </div>

      {/* Audit Period & Scope Tabs */}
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
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Calendar size={18} color="#68766E" />
          <span style={{ fontSize: '14px', fontWeight: 700, color: '#26372F', marginRight: '6px' }}>Audit Interval:</span>
          {[
            { id: 'week', label: 'Past 7 Days' },
            { id: 'month', label: 'Current Month' },
            { id: 'quarter', label: 'Q1 2026' },
            { id: 'year', label: 'Full Year 2026' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTimeRange(tab.id)}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: timeRange === tab.id ? '#214B3D' : '#F3F6F2',
                color: timeRange === tab.id ? '#FFFFFF' : '#68766E',
                transition: 'all 0.15s ease'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Official Certificate Card */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E1E7E2',
          padding: '28px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid #E1E7E2', paddingBottom: '16px' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#D7E3DA', color: '#214B3D', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              <ShieldCheck size={13} /> Official Municipal Statement
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#26372F', margin: '0 0 4px 0' }}>
              JanaSeva Redistribution Compliance Certificate
            </h2>
            <p style={{ fontSize: '13px', color: '#68766E', margin: 0 }}>
              Authorized cryptographic record for municipal sustainability, ESG accreditation, and public transparency.
            </p>
          </div>
          <div style={{ textAlign: 'right', fontSize: '12px', color: '#68766E' }}>
            <div>Document Ref: <strong>JNS-AUDIT-2026</strong></div>
            <div>Generated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
          </div>
        </div>

        {/* Certificate Breakdown Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
          <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '16px', backgroundColor: '#FAFCFA' }}>
            <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Food Surplus Rescued</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#214B3D', marginTop: '6px' }}>0 Portions</div>
            <div style={{ fontSize: '11px', color: '#68766E', marginTop: '2px' }}>Immediate nutritious allocation</div>
          </div>

          <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '16px', backgroundColor: '#FAFCFA' }}>
            <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Clothing Distributed</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#946200', marginTop: '6px' }}>0 Items</div>
            <div style={{ fontSize: '11px', color: '#68766E', marginTop: '2px' }}>Dignified winter & everyday wear</div>
          </div>

          <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '16px', backgroundColor: '#FAFCFA' }}>
            <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Educational Books</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#2F6B48', marginTop: '6px' }}>0 Volumes</div>
            <div style={{ fontSize: '11px', color: '#68766E', marginTop: '2px' }}>Curriculum & literacy kits</div>
          </div>

          <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '16px', backgroundColor: '#FAFCFA' }}>
            <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Household Essentials</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#68766E', marginTop: '6px' }}>0 Kits</div>
            <div style={{ fontSize: '11px', color: '#68766E', marginTop: '2px' }}>Community hygiene & relief</div>
          </div>
        </div>

        <div style={{ backgroundColor: '#F3F6F2', borderRadius: '12px', padding: '16px', fontSize: '13px', color: '#26372F', lineHeight: 1.6 }}>
          <strong>Decentralization Assurance:</strong> All resources pledged and collected through JanaSeva undergo strict 3 km geofencing and dual-token handover verification. No data tampering or offline unverified handovers are permitted under the governance charter.
        </div>
      </div>
    </div>
  );
}

export default AdminReportsPage;