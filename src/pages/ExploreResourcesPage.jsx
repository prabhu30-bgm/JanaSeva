import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  ArrowRight,
  Filter,
  RotateCw,
  Globe,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Card, Button, Spinner, EmptyState, ErrorState } from '@janaseva/ui';
import hubService from '../services/hubService';

const CATEGORY_VISUALS = {
  food: {
    title: 'Food',
    color: '#214B3D',
    bgLight: '#D7E3DA',
    iconEmoji: '🍲',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
  },
  cloth: {
    title: 'Cloth',
    color: '#946200',
    bgLight: '#FDF4E2',
    iconEmoji: '👕',
    image: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=800&q=80'
  },
  clothes: {
    title: 'Cloth',
    color: '#946200',
    bgLight: '#FDF4E2',
    iconEmoji: '👕',
    image: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=800&q=80'
  },
  clothing: {
    title: 'Cloth',
    color: '#946200',
    bgLight: '#FDF4E2',
    iconEmoji: '👕',
    image: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=800&q=80'
  },
  books: {
    title: 'Books',
    color: '#214B3D',
    bgLight: '#D7E3DA',
    iconEmoji: '📚',
    image: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=800&q=80'
  },
  other: {
    title: 'Other',
    color: '#8DAA99',
    bgLight: '#F3F6F2',
    iconEmoji: '📦',
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80'
  },
  medical: {
    title: 'Other',
    color: '#8DAA99',
    bgLight: '#F3F6F2',
    iconEmoji: '📦',
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80'
  }
};

const CANONICAL_CATEGORIES = [
  {
    key: 'Food',
    matchKeys: ['food'],
    defaultBatchId: 'BATCH-FOOD-01',
    defaultUnit: 'portions',
    defaultPoint: 'HUB-01 • Koramangala Community Point',
    visualKey: 'food'
  },
  {
    key: 'Cloth',
    matchKeys: ['cloth', 'clothes', 'clothing'],
    defaultBatchId: 'BATCH-CLOTH-01',
    defaultUnit: 'items',
    defaultPoint: 'HUB-02 • Indiranagar Redistribution Center',
    visualKey: 'cloth'
  },
  {
    key: 'Books',
    matchKeys: ['books', 'book'],
    defaultBatchId: 'BATCH-BOOK-01',
    defaultUnit: 'books',
    defaultPoint: 'HUB-03 • Malleshwaram Seva Point',
    visualKey: 'books'
  },
  {
    key: 'Other',
    matchKeys: ['other', 'medical', 'hygiene'],
    defaultBatchId: 'BATCH-MED-01',
    defaultUnit: 'kits',
    defaultPoint: 'HUB-04 • Jayanagar Resource Hub',
    visualKey: 'other'
  }
];

export function ExploreResourcesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Selected Hub: 'all' or specific hubId (e.g. 'HUB-01')
  const [selectedHubId, setSelectedHubId] = useState('all');
  // Selected Category filter: 'All', 'Food', 'Cloth', 'Books', 'Other'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  // Data states
  const [hubs, setHubs] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const categories = ['All', 'Food', 'Cloth', 'Books', 'Other'];

  const fetchData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      const [inventoryData, hubsData] = await Promise.all([
        hubService.getAllAvailableInventory(),
        hubService.getHubs()
      ]);
      setItems(inventoryData || []);
      setHubs(hubsData?.hubs || []);
    } catch (err) {
      console.error('Failed to load explore data:', err);
      if (!silent) {
        setError(err.response?.data?.error?.message || 'Could not load resources and hub network.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    const handleInventoryUpdate = () => {
      fetchData(true);
    };
    window.addEventListener('janaseva:inventory_updated', handleInventoryUpdate);
    return () => {
      window.removeEventListener('janaseva:inventory_updated', handleInventoryUpdate);
    };
  }, []);

  // Calculate live dynamic counts for the 4 canonical categories based on the selected hub
  const categoryTotals = useMemo(() => {
    const totals = { food: 0, cloth: 0, books: 0, other: 0 };
    CANONICAL_CATEGORIES.forEach((cat) => {
      const matching = items.filter((item) => {
        const matchesCategory = cat.matchKeys.includes((item.category || '').toLowerCase());
        const matchesHub =
          selectedHubId === 'all' ||
          (item.hubId || '').toUpperCase() === selectedHubId.toUpperCase();
        return matchesCategory && matchesHub;
      });
      totals[cat.key.toLowerCase()] = matching.reduce(
        (acc, curr) => acc + (curr.qtyAvailable || 0),
        0
      );
    });
    return totals;
  }, [items, selectedHubId]);

  // Current selected hub object
  const activeHubObj = useMemo(() => {
    if (selectedHubId === 'all') return null;
    return hubs.find((h) => h.hubId?.toUpperCase() === selectedHubId.toUpperCase()) || null;
  }, [hubs, selectedHubId]);

  // Consolidate into authoritative option cards: Food, Cloth, Books, Other
  const mappedResources = useMemo(() => {
    return CANONICAL_CATEGORIES.filter((cat) => {
      // Filter by Category tab
      if (selectedCategory !== 'All' && selectedCategory.toLowerCase() !== cat.key.toLowerCase()) {
        return false;
      }
      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return cat.key.toLowerCase().includes(q);
      }
      return true;
    }).map((cat) => {
      const visual = CATEGORY_VISUALS[cat.visualKey] || CATEGORY_VISUALS.other;

      // Filter items strictly by Category AND Selected Hub, sorting largest stock batch first
      const matchingItems = items
        .filter((item) => {
          const matchesCat = cat.matchKeys.includes((item.category || '').toLowerCase());
          const matchesHub =
            selectedHubId === 'all' ||
            (item.hubId || '').toUpperCase() === selectedHubId.toUpperCase();
          return matchesCat && matchesHub;
        })
        .sort((a, b) => (b.qtyAvailable || 0) - (a.qtyAvailable || 0));

      const totalQty = matchingItems.reduce((acc, curr) => acc + (curr.qtyAvailable || 0), 0);
      const primaryItem = matchingItems[0];
      const batchId = primaryItem?.batchId || cat.defaultBatchId;
      const unit = primaryItem?.unit || cat.defaultUnit;

      // Location label
      let pointLabel = '';
      if (selectedHubId === 'all') {
        pointLabel = 'All Network Hubs (Bengaluru)';
      } else if (activeHubObj) {
        pointLabel = `${activeHubObj.name} (#${activeHubObj.hubId})`;
      } else {
        pointLabel = primaryItem ? `${primaryItem.hubName || primaryItem.hubId}` : cat.defaultPoint;
      }

      return {
        id: batchId,
        category: cat.key.toLowerCase(),
        title: cat.key,
        portions: `${totalQty} ${unit} available`,
        rawQuantity: totalQty,
        unit,
        point: pointLabel,
        hubAddress: activeHubObj ? activeHubObj.address : '',
        status: totalQty > 0 ? 'Available' : 'Depleted',
        iconEmoji: visual.iconEmoji,
        bgLight: visual.bgLight,
        color: visual.color,
        image: visual.image,
        isOutOfStock: totalQty === 0
      };
    });
  }, [items, selectedHubId, selectedCategory, searchQuery, activeHubObj]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', maxWidth: '1280px', margin: '0 auto' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Explore Resources
          </h1>
          <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
            Find resources available near you across decentralized JanaSeva Points.
          </p>
        </div>

        {/* Search input */}
        <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
          <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#8DAA99' }}>
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Search food, cloth, books, or kits..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              height: '42px',
              paddingLeft: '40px',
              paddingRight: '14px',
              borderRadius: '9999px',
              border: '1px solid #E1E7E2',
              backgroundColor: '#FFFFFF',
              fontSize: '13px',
              color: '#26372F',
              outline: 'none',
              boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
            }}
          />
        </div>
      </div>

      {/* 1. Hub Selection Section */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E1E7E2',
          padding: '16px 20px',
          boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <MapPin size={16} color="#214B3D" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#26372F', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Select JanaSeva Hub Point:
          </span>
        </div>

        {/* Hubs Selector Pills */}
        <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '4px', flexWrap: 'wrap' }}>
          {/* All Hubs Pill */}
          <button
            type="button"
            onClick={() => setSelectedHubId('all')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 18px',
              borderRadius: '9999px',
              fontSize: '13px',
              fontWeight: selectedHubId === 'all' ? 700 : 600,
              backgroundColor: selectedHubId === 'all' ? '#214B3D' : '#F3F6F2',
              color: selectedHubId === 'all' ? '#FFFFFF' : '#26372F',
              border: selectedHubId === 'all' ? '1px solid #214B3D' : '1px solid #E1E7E2',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              boxShadow: selectedHubId === 'all' ? '0 2px 8px rgba(33, 75, 61, 0.25)' : 'none'
            }}
          >
            <Globe size={14} />
            <span>All Hubs (Combined)</span>
          </button>

          {/* Individual Hub Pills */}
          {hubs.map((hub) => {
            const isSelected = selectedHubId.toUpperCase() === hub.hubId?.toUpperCase();
            return (
              <button
                key={hub.hubId}
                type="button"
                onClick={() => setSelectedHubId(hub.hubId)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 18px',
                  borderRadius: '9999px',
                  fontSize: '13px',
                  fontWeight: isSelected ? 700 : 600,
                  backgroundColor: isSelected ? '#214B3D' : '#F3F6F2',
                  color: isSelected ? '#FFFFFF' : '#26372F',
                  border: isSelected ? '1px solid #214B3D' : '1px solid #E1E7E2',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: isSelected ? '0 2px 8px rgba(33, 75, 61, 0.25)' : 'none'
                }}
              >
                <MapPin size={13} color={isSelected ? '#FFFFFF' : '#214B3D'} />
                <span>{hub.hubId} • {hub.locality || hub.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Hub Location Subtitle Strip */}
        <div style={{ marginTop: '12px', fontSize: '12px', color: '#68766E', display: 'flex', alignItems: 'center', gap: '6px' }}>
          {selectedHubId === 'all' ? (
            <span>
              🌐 Showing aggregated real-time stock across all <strong>{hubs.length || 4} verified community hubs</strong> in Bengaluru.
            </span>
          ) : (
            <span>
              📍 Showing dedicated stock at <strong>{activeHubObj?.name || selectedHubId}</strong> ({activeHubObj?.address || 'Operating 08:00 AM - 08:00 PM'})
            </span>
          )}
        </div>
      </div>

      {/* 2. Real-Time Resource Breakdown Pill Tally Bar (The Exact Style Requested!) */}
      <div
        style={{
          backgroundColor: '#FAFCFA',
          border: '1px solid #D7E3DA',
          borderRadius: '16px',
          padding: '14px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Layers size={16} color="#214B3D" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#26372F' }}>
            {selectedHubId === 'all' ? 'All Hubs Resource Tally:' : `${selectedHubId} Resource Tally:`}
          </span>
        </div>

        {/* Tally Metrics */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Food */}
          <div
            onClick={() => setSelectedCategory('Food')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '9999px',
              backgroundColor: selectedCategory === 'Food' ? '#D7E3DA' : '#FFFFFF',
              border: '1px solid #D7E3DA',
              fontSize: '13px',
              fontWeight: 600,
              color: '#214B3D',
              cursor: 'pointer'
            }}
          >
            <span>🍲 Food :</span>
            <strong style={{ fontSize: '15px', color: categoryTotals.food > 0 ? '#15803D' : '#9CA3AF' }}>
              {categoryTotals.food}
            </strong>
          </div>

          {/* Cloth */}
          <div
            onClick={() => setSelectedCategory('Cloth')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '9999px',
              backgroundColor: selectedCategory === 'Cloth' ? '#FEF3C7' : '#FFFFFF',
              border: '1px solid #FDE68A',
              fontSize: '13px',
              fontWeight: 600,
              color: '#946200',
              cursor: 'pointer'
            }}
          >
            <span>👕 Cloth :</span>
            <strong style={{ fontSize: '15px', color: categoryTotals.cloth > 0 ? '#B45309' : '#9CA3AF' }}>
              {categoryTotals.cloth}
            </strong>
          </div>

          {/* Books */}
          <div
            onClick={() => setSelectedCategory('Books')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '9999px',
              backgroundColor: selectedCategory === 'Books' ? '#D7E3DA' : '#FFFFFF',
              border: '1px solid #D7E3DA',
              fontSize: '13px',
              fontWeight: 600,
              color: '#214B3D',
              cursor: 'pointer'
            }}
          >
            <span>📚 Books :</span>
            <strong style={{ fontSize: '15px', color: categoryTotals.books > 0 ? '#15803D' : '#9CA3AF' }}>
              {categoryTotals.books}
            </strong>
          </div>

          {/* Other */}
          <div
            onClick={() => setSelectedCategory('Other')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '9999px',
              backgroundColor: selectedCategory === 'Other' ? '#F3F6F2' : '#FFFFFF',
              border: '1px solid #E1E7E2',
              fontSize: '13px',
              fontWeight: 600,
              color: '#26372F',
              cursor: 'pointer'
            }}
          >
            <span>📦 Other :</span>
            <strong style={{ fontSize: '15px', color: categoryTotals.other > 0 ? '#214B3D' : '#9CA3AF' }}>
              {categoryTotals.other}
            </strong>
          </div>
        </div>
      </div>

      {/* 3. Category Filter Tabs */}
      <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '2px' }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            style={{
              padding: '8px 20px',
              borderRadius: '9999px',
              fontSize: '13px',
              fontWeight: selectedCategory === cat ? 700 : 600,
              backgroundColor: selectedCategory === cat ? '#214B3D' : '#FFFFFF',
              color: selectedCategory === cat ? '#FFFFFF' : '#4B5563',
              border: selectedCategory === cat ? '1px solid #214B3D' : '1px solid #E1E7E2',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              boxShadow: selectedCategory === cat ? '0 2px 6px rgba(33, 75, 61, 0.2)' : 'none'
            }}
          >
            {cat === 'All' ? 'All Categories' : cat}
          </button>
        ))}
      </div>

      {/* 4. Resource Cards Grid */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '320px', gap: '16px' }}>
          <Spinner size="lg" />
          <div style={{ color: '#68766E', fontSize: '14px' }}>Loading verified available inventory from Hubs...</div>
        </div>
      ) : error ? (
        <Card>
          <ErrorState
            title="Could Not Retrieve Resources"
            message={error}
            action={
              <Button variant="primary" size="md" icon={<RotateCw size={14} />} onClick={fetchData}>
                Retry Connection
              </Button>
            }
          />
        </Card>
      ) : mappedResources.length === 0 ? (
        <Card style={{ padding: '36px 20px' }}>
          <EmptyState
            title="No Resources Found"
            message={`No resources found matching "${searchQuery}" in ${selectedCategory} category.`}
            action={
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                  setSelectedHubId('all');
                }}
              >
                Reset All Filters
              </Button>
            }
          />
        </Card>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: '24px'
          }}
        >
          {mappedResources.map((res) => (
            <div
              key={res.id + res.title}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                border: '1px solid #E1E7E2',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                opacity: res.isOutOfStock ? 0.85 : 1
              }}
            >
              {/* Card Image Banner */}
              <div
                style={{
                  height: '175px',
                  backgroundColor: res.bgLight,
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden'
                }}
              >
                <img
                  src={res.image}
                  alt={res.title}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    filter: res.isOutOfStock ? 'grayscale(40%)' : 'none'
                  }}
                />

                {/* Status Badge */}
                <span
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    backgroundColor: res.isOutOfStock ? '#FEE2E2' : '#DCFCE7',
                    color: res.isOutOfStock ? '#991B1B' : '#15803D',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '4px 12px',
                    borderRadius: '9999px',
                    border: res.isOutOfStock ? '1px solid #FECACA' : '1px solid #BBF7D0',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {res.isOutOfStock ? '● Out of Stock' : '● Available'}
                </span>
              </div>

              {/* Card Content */}
              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', flex: 1, gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <span style={{ fontSize: '20px' }}>{res.iconEmoji}</span>
                    <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#26372F', margin: 0 }}>
                      {res.title}
                    </h3>
                  </div>

                  {/* Highlighted Counter */}
                  <div style={{ marginTop: '8px' }}>
                    <span
                      style={{
                        fontSize: '22px',
                        fontWeight: 800,
                        color: res.isOutOfStock ? '#9CA3AF' : '#214B3D'
                      }}
                    >
                      {res.rawQuantity}
                    </span>
                    <span
                      style={{
                        fontSize: '14px',
                        fontWeight: 600,
                        color: res.isOutOfStock ? '#9CA3AF' : '#4B5563',
                        marginLeft: '6px'
                      }}
                    >
                      {res.unit} available
                    </span>
                  </div>
                </div>

                {/* Location indicator */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#68766E' }}>
                  <MapPin size={14} color="#214B3D" />
                  <span style={{ fontWeight: 500 }}>{res.point}</span>
                </div>

                {/* Action Button */}
                <div style={{ marginTop: 'auto', paddingTop: '12px' }}>
                  {res.isOutOfStock ? (
                    <div>
                      <button
                        type="button"
                        disabled
                        style={{
                          width: '100%',
                          padding: '10px 16px',
                          borderRadius: '9999px',
                          fontWeight: 600,
                          fontSize: '13px',
                          backgroundColor: '#F3F4F6',
                          color: '#9CA3AF',
                          border: '1px solid #E5E7EB',
                          cursor: 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px'
                        }}
                      >
                        <span>Unavailable at {selectedHubId === 'all' ? 'any Hub' : selectedHubId}</span>
                      </button>
                      {selectedHubId !== 'all' && (
                        <div style={{ textAlign: 'center', marginTop: '6px' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedHubId('all')}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#214B3D',
                              fontSize: '11px',
                              fontWeight: 600,
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              padding: 0
                            }}
                          >
                            Check other hubs
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      onClick={() => navigate(`/explore/${res.id}?hubId=${encodeURIComponent(selectedHubId)}&category=${encodeURIComponent(res.category)}`)}
                      style={{
                        borderRadius: '9999px',
                        fontWeight: 700,
                        fontSize: '13px',
                        backgroundColor: '#214B3D',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px'
                      }}
                    >
                      <span>View Resource & Reserve</span>
                      <ArrowRight size={14} />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ExploreResourcesPage;
