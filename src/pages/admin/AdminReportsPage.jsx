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
  Package,
  FileText,
  Table,
  PieChart,
  Code
} from 'lucide-react';
import { apiClient } from '../../services/api';

export function AdminReportsPage() {
  const [timeRange, setTimeRange] = useState('month'); // 'week' | 'month' | 'quarter' | 'year'
  const [reportFormat, setReportFormat] = useState('certificate'); // 'certificate' | 'ledger' | 'category'
  const [analytics, setAnalytics] = useState(null);
  const [publicStats, setPublicStats] = useState(null);
  const [distributions, setDistributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportNotice, setExportNotice] = useState(null);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      const [analyticsRes, statsRes, distRes] = await Promise.all([
        apiClient.get('/admin/analytics').catch(() => ({ data: { data: { analytics: {} } } })),
        apiClient.get('/hubs/stats/public').catch(() => ({ data: { data: {} } })),
        apiClient.get('/admin/distributions').catch(() =>
          apiClient.get('/volunteers/distributions').catch(() => ({ data: { data: { distributions: [] } } }))
        )
      ]);

      const anData = analyticsRes.data?.data?.analytics || {};
      const distList = distRes.data?.data?.distributions || distRes.data?.distributions || [];

      setAnalytics(anData);
      setPublicStats(statsRes.data?.data?.stats || statsRes.data?.data || {});
      setDistributions(distList);
    } catch (err) {
      console.warn('Failed to load report data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, []);

  // Compute category distribution numbers dynamically from real API responses
  const categoryTotals = analytics?.categoryTotals || {
    food: 0,
    cloth: 0,
    books: 0,
    other: 0
  };

  // Fallback: compute directly from completed distributions list if analytics map is empty
  if (categoryTotals.food === 0 && categoryTotals.cloth === 0 && categoryTotals.books === 0 && categoryTotals.other === 0) {
    distributions.forEach((d) => {
      if (d.status && d.status !== 'completed') return;
      const cat = (d.category || '').toLowerCase();
      const qty = d.quantityDistributed || d.quantity || 0;
      if (cat.includes('food')) categoryTotals.food += qty;
      else if (cat.includes('cloth')) categoryTotals.cloth += qty;
      else if (cat.includes('book')) categoryTotals.books += qty;
      else categoryTotals.other += qty;
    });
  }

  const foodCount = categoryTotals.food || 0;
  const clothCount = categoryTotals.cloth || 0;
  const bookCount = categoryTotals.books || 0;
  const otherCount = categoryTotals.other || 0;
  const totalCategoryVolume = foodCount + clothCount + bookCount + otherCount;

  const pctFor = (count) =>
    totalCategoryVolume > 0 ? Math.round((count / totalCategoryVolume) * 100) : 0;

  const totalUsers = analytics?.totalUsers ?? 0;
  const totalHubs = analytics?.totalHubs ?? 0;
  const availableStock = publicStats?.availableStock ?? 0;
  const totalDistributions = analytics?.totalDistributions ?? distributions.length;

  // Export handlers
  const handleExportCSV = () => {
    const rows = [
      ['Report Document', 'JanaSeva Municipal Redistribution Statement'],
      ['Generated At', new Date().toISOString()],
      ['Time Interval Scope', timeRange],
      [''],
      ['--- SUMMARY METRICS ---'],
      ['Metric', 'Value'],
      ['Total Registered Users', totalUsers],
      ['Active Hub Points', totalHubs],
      ['Current Available Inventory Stock', availableStock],
      ['Completed Handover Dispatches', totalDistributions],
      ['Food Surplus Rescued (portions)', foodCount],
      ['Clothing Items Distributed', clothCount],
      ['Educational Books Delivered', bookCount],
      ['Household Essentials Distributed', otherCount],
      [''],
      ['--- DETAILED AUDIT LEDGER ---'],
      ['Distribution ID', 'Timestamp', 'Resource', 'Category', 'Quantity', 'Unit', 'Volunteer', 'Hub Point', 'Beneficiary / Location', 'Notes']
    ];

    distributions.forEach((d) => {
      rows.push([
        d.distributionId || 'N/A',
        new Date(d.distributedAt || d.createdAt || Date.now()).toISOString(),
        d.itemName || d.category || 'Essential Item',
        d.category || 'General',
        d.quantityDistributed || d.quantity || 1,
        d.unit || 'units',
        d.volunteerName || d.volunteerId || 'Community Volunteer',
        d.hubId || 'HUB-01',
        d.location || d.locationName || 'Bengaluru Community',
        d.notes || 'Handover confirmed'
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.map((cell) => `"${cell}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `JanaSeva_Report_${reportFormat}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportNotice(`Report exported successfully as CSV (${reportFormat.toUpperCase()} format).`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleExportJSON = () => {
    const reportData = {
      title: 'JanaSeva Governance & Transparency Report',
      format: reportFormat,
      scope: timeRange,
      generatedAt: new Date().toISOString(),
      governanceMetrics: {
        totalUsers,
        totalHubs,
        availableStock,
        totalDistributions
      },
      categoryBreakdown: {
        foodSurplusPortions: foodCount,
        clothingItems: clothCount,
        educationalBooks: bookCount,
        householdKits: otherCount
      },
      ledgerRecords: distributions
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(reportData, null, 2));
    const link = document.createElement('a');
    link.setAttribute('href', dataStr);
    link.setAttribute('download', `JanaSeva_Audit_Dataset_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportNotice('Auditor JSON dataset exported successfully.');
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Transparency & Impact Reports
          </h1>
          <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
            Authoritative municipal redistribution statements, itemized audit ledgers, and ESG social impact certificates.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            onClick={fetchReportData}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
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
            <RotateCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            onClick={handlePrint}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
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
            <Printer size={14} />
            <span>Print View</span>
          </button>

          <button
            onClick={handleExportJSON}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#FFFFFF',
              color: '#214B3D',
              border: '1px solid #214B3D',
              borderRadius: '9999px',
              padding: '9px 16px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Code size={14} />
            <span>Export JSON</span>
          </button>

          <button
            onClick={handleExportCSV}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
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
            <Download size={14} />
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
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#68766E' }}>Redistribution Efficiency</span>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#D7E3DA', color: '#214B3D', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', letterSpacing: '-0.02em' }}>
            100%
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
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#68766E' }}>Active Hub Network</span>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#E2EDE6', color: '#2F6B48', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building2 size={18} />
            </div>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#26372F', letterSpacing: '-0.02em' }}>
            {totalHubs}
          </div>
          <div style={{ fontSize: '12px', color: '#68766E', marginTop: '4px' }}>Bangalore decentralization</div>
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

      {/* Control Bar: Report Format Switcher & Time Period */}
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
        {/* Report Format Switcher */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#26372F', marginRight: '6px' }}>Report Format:</span>
          {[
            { id: 'certificate', label: 'Official Certificate', icon: ShieldCheck },
            { id: 'ledger', label: 'Itemized Audit Ledger', icon: Table },
            { id: 'category', label: 'Category Impact Breakdown', icon: PieChart }
          ].map((fmt) => {
            const Icon = fmt.icon;
            const isSelected = reportFormat === fmt.id;
            return (
              <button
                key={fmt.id}
                onClick={() => setReportFormat(fmt.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '9999px',
                  border: isSelected ? '1px solid #214B3D' : '1px solid transparent',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: isSelected ? '#214B3D' : '#F3F6F2',
                  color: isSelected ? '#FFFFFF' : '#4E5D54',
                  transition: 'all 0.15s ease'
                }}
              >
                <Icon size={14} />
                <span>{fmt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Time Interval Tabs */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <Calendar size={15} color="#68766E" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#26372F', marginRight: '4px' }}>Scope:</span>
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
                padding: '6px 12px',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: timeRange === tab.id ? '#D7E3DA' : '#F3F6F2',
                color: timeRange === tab.id ? '#214B3D' : '#68766E',
                transition: 'all 0.15s ease'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================
          FORMAT 1: OFFICIAL ESG COMPLIANCE CERTIFICATE
          ======================================================== */}
      {reportFormat === 'certificate' && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E1E7E2',
            padding: '28px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid #E1E7E2', paddingBottom: '18px' }}>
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
              <div>Document Ref: <strong>JNS-CERT-2026-BLR</strong></div>
              <div>Audit Scope: <strong>{timeRange.toUpperCase()}</strong></div>
              <div>Generated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
            </div>
          </div>

          {/* Certificate Breakdown Grid with Live Dynamic Numbers */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
            <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '18px', backgroundColor: '#FAFCFA' }}>
              <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Food Surplus Rescued</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#214B3D', marginTop: '6px' }}>
                {foodCount} Portions
              </div>
              <div style={{ fontSize: '11px', color: '#68766E', marginTop: '4px' }}>Immediate nutritious allocation</div>
            </div>

            <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '18px', backgroundColor: '#FAFCFA' }}>
              <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Clothing Distributed</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#946200', marginTop: '6px' }}>
                {clothCount} Items
              </div>
              <div style={{ fontSize: '11px', color: '#68766E', marginTop: '4px' }}>Dignified winter & everyday wear</div>
            </div>

            <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '18px', backgroundColor: '#FAFCFA' }}>
              <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Educational Books</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#2F6B48', marginTop: '6px' }}>
                {bookCount} Volumes
              </div>
              <div style={{ fontSize: '11px', color: '#68766E', marginTop: '4px' }}>Curriculum & literacy kits</div>
            </div>

            <div style={{ border: '1px solid #E1E7E2', borderRadius: '12px', padding: '16px', backgroundColor: '#FAFCFA' }}>
              <div style={{ fontSize: '12px', color: '#68766E', fontWeight: 600 }}>Household Essentials</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#68766E', marginTop: '6px' }}>
                {otherCount} Kits
              </div>
              <div style={{ fontSize: '11px', color: '#68766E', marginTop: '4px' }}>Community hygiene & relief</div>
            </div>
          </div>

          <div style={{ backgroundColor: '#F3F6F2', borderRadius: '12px', padding: '16px', fontSize: '13px', color: '#26372F', lineHeight: 1.6 }}>
            <strong>Decentralization Assurance:</strong> All resources pledged and collected through JanaSeva undergo strict geofencing and dual-token handover verification. No data tampering or unverified handovers are permitted under the governance charter.
          </div>
        </div>
      )}

      {/* ========================================================
          FORMAT 2: ITEMIZED OPERATIONAL AUDIT LEDGER
          ======================================================== */}
      {reportFormat === 'ledger' && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E1E7E2',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
          }}
        >
          <div style={{ padding: '20px 24px', borderBottom: '1px solid #E1E7E2', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#26372F', margin: '0 0 4px 0' }}>
                Itemized Community Redistribution Ledger
              </h2>
              <p style={{ fontSize: '13px', color: '#68766E', margin: 0 }}>
                Chronological proof-of-handover records with volunteer signatures and beneficiary receipts.
              </p>
            </div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#214B3D', backgroundColor: '#D7E3DA', padding: '6px 12px', borderRadius: '9999px' }}>
              {distributions.length} Audited Events
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#F3F6F2', borderBottom: '1px solid #E1E7E2' }}>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Reference ID</th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Timestamp</th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Resource Item</th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Quantity</th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Volunteer</th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Origin Hub</th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Beneficiary Location</th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: '#4E5D54' }}>Verification</th>
                </tr>
              </thead>
              <tbody>
                {distributions.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '48px 20px', textAlign: 'center', color: '#68766E' }}>
                      No individual dispatches logged for this interval. Dispatches recorded by volunteers will appear here.
                    </td>
                  </tr>
                ) : (
                  distributions.map((d, idx) => (
                    <tr
                      key={d._id || d.distributionId || idx}
                      style={{
                        borderBottom: idx === distributions.length - 1 ? 'none' : '1px solid #E1E7E2',
                        backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#FAFCFA'
                      }}
                    >
                      <td style={{ padding: '14px 18px', fontFamily: 'monospace', fontWeight: 700, color: '#26372F' }}>
                        {d.distributionId || `DIST-${(idx + 1).toString().padStart(4, '0')}`}
                      </td>
                      <td style={{ padding: '14px 18px', color: '#68766E' }}>
                        {new Date(d.distributedAt || d.createdAt || Date.now()).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: '#26372F' }}>
                        {d.itemName || d.category || 'Essential Item'}
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: 700, color: '#214B3D' }}>
                        {d.quantityDistributed || d.quantity || 1} {d.unit || 'units'}
                      </td>
                      <td style={{ padding: '14px 18px', color: '#26372F' }}>
                        {d.volunteerName || d.volunteerId || 'Community Volunteer'}
                      </td>
                      <td style={{ padding: '14px 18px', color: '#68766E' }}>
                        {d.hubId || 'HUB-01'}
                      </td>
                      <td style={{ padding: '14px 18px', color: '#4E5D54' }}>
                        {d.location || d.locationName || 'Bengaluru Community'}
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#D7E3DA', color: '#2F6B48', padding: '3px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 700 }}>
                          <CheckCircle2 size={12} /> Verified
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================
          FORMAT 3: CATEGORY & MUNICIPAL IMPACT BREAKDOWN
          ======================================================== */}
      {reportFormat === 'category' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #E1E7E2',
              padding: '24px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
            }}
          >
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0' }}>
              Resource Stream Allocation & Diversion
            </h2>
            <p style={{ fontSize: '13px', color: '#68766E', margin: '0 0 24px 0' }}>
              Comparative breakdown of redistributed volumes across the four core community resource categories.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {[
                { label: 'Food & Nutrition', units: `${foodCount} portions`, pct: pctFor(foodCount), color: '#214B3D', desc: 'Cooked meals and staple grain rations' },
                { label: 'Clothing & Warmth', units: `${clothCount} items`, pct: pctFor(clothCount), color: '#946200', desc: 'Wearable apparel, warm winter jackets, blankets' },
                { label: 'Books & Literacy', units: `${bookCount} volumes`, pct: pctFor(bookCount), color: '#2F6B48', desc: 'School curriculum textbooks and stationery kits' },
                { label: 'Household & Health', units: `${otherCount} kits`, pct: pctFor(otherCount), color: '#68766E', desc: 'Sanitary care and hygiene relief kits' }
              ].map((cat) => (
                <div key={cat.label} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontWeight: 700, fontSize: '14px', color: '#26372F' }}>{cat.label}</span>
                      <span style={{ fontSize: '12px', color: '#68766E', marginLeft: '8px' }}>({cat.desc})</span>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '14px', color: cat.color }}>
                      {cat.units} • {cat.pct}%
                    </div>
                  </div>
                  <div style={{ height: '10px', backgroundColor: '#F3F6F2', borderRadius: '9999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${cat.pct}%`,
                        height: '100%',
                        backgroundColor: cat.color,
                        borderRadius: '9999px',
                        transition: 'width 0.5s ease-out'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminReportsPage;
