import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  ArrowRight,
  Filter,
  RotateCw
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
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const categories = ['All', 'Food', 'Cloth', 'Books', 'Other'];

  const fetchInventory = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await hubService.getAllAvailableInventory();
      setItems(data || []);
    } catch (err) {
      console.error('Failed to load available inventory:', err);
      setError(err.response?.data?.error?.message || 'Could not load available resources.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  // Consolidate into authoritative option cards: Food, Cloth, Books, Other (or empty when no stock exists)
  const mappedResources = items.length === 0
    ? []
    : CANONICAL_CATEGORIES
        .filter((cat) => {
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
        })
        .map((cat) => {
          const visual = CATEGORY_VISUALS[cat.visualKey] || CATEGORY_VISUALS.other;
          const matchingItems = items.filter((item) =>
            cat.matchKeys.includes((item.category || '').toLowerCase())
          );

          if (matchingItems.length === 0) return null;

          const totalQty = matchingItems.reduce((acc, curr) => acc + (curr.qtyAvailable || 0), 0);
          const primaryItem = matchingItems[0];
          const batchId = primaryItem?.batchId || cat.defaultBatchId;
          const unit = primaryItem?.unit || cat.defaultUnit;
          const point = primaryItem ? `${primaryItem.hubName || primaryItem.hubId}` : cat.defaultPoint;
          const hubAddress = primaryItem?.hubAddress || '';

          return {
            id: batchId,
            category: cat.key.toLowerCase(),
            title: cat.key, // Strictly "Food", "Cloth", "Books", "Other"
            subtitle: `Community Verified ${cat.key} stock`,
            portions: `${totalQty} ${unit} available`,
            rawQuantity: totalQty,
            unit: unit,
            point: point,
            hubAddress: hubAddress,
            distance: primaryItem?.distance ? `${primaryItem.distance.toFixed(1)} km` : (selectedHubId !== 'all' ? 'Selected Hub' : 'Active Network Hub'),
            availableUntil: 'Operating hours (08:00 AM - 08:00 PM)',
            status: totalQty > 0 ? 'Available' : 'Depleted',
            iconEmoji: visual.iconEmoji,
            bgLight: visual.bgLight,
            color: visual.color,
            image: visual.image,
            description: `Verified ${cat.key} inventory available for reservation across JanaSeva Points.`
          };
        })
        .filter(Boolean);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text-primary)', margin: '0 0 4px 0', letterSpacing: '-0.02em' }}>
            Explore Resources
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', margin: 0 }}>
            Find resources available near you across decentralized JanaSeva Points.
          </p>
        </div>

        {/* Search input */}
        <div style={{ position: 'relative', width: '300px', maxWidth: '100%' }}>
          <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}>
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Search resources..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              height: '40px',
              paddingLeft: '38px',
              paddingRight: '14px',
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--color-border)',
              backgroundColor: 'var(--color-surface)',
              fontSize: '13px',
              color: 'var(--color-text-primary)',
              outline: 'none',
              boxShadow: 'var(--shadow-sm)'
            }}
          />
        </div>
      </div>

      {/* Category Pills Filter Bar */}
      <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '4px' }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            style={{
              padding: '8px 20px',
              borderRadius: 'var(--radius-full)',
              fontSize: '13px',
              fontWeight: selectedCategory === cat ? 700 : 500,
              backgroundColor: selectedCategory === cat ? 'var(--color-primary)' : 'var(--color-surface)',
              color: selectedCategory === cat ? '#FFFFFF' : 'var(--color-text-secondary)',
              border: selectedCategory === cat ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              boxShadow: selectedCategory === cat ? '0 2px 6px rgba(33, 75, 61, 0.25)' : 'none'
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Resource Cards Grid */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', gap: '16px' }}>
          <Spinner size="lg" />
          <div style={{ color: 'var(--color-text-secondary)', fontSize: '14px' }}>Loading verified available inventory from Hubs...</div>
        </div>
      ) : error ? (
        <Card>
          <ErrorState
            title="Could Not Retrieve Resources"
            message={error}
            action={
              <Button variant="primary" size="md" icon={<RotateCw size={14} />} onClick={fetchInventory}>
                Retry Connection
              </Button>
            }
          />
        </Card>
      ) : mappedResources.length === 0 ? (
        <Card style={{ padding: '32px 20px' }}>
          <EmptyState
            title="No Resources Available"
            message={
              selectedCategory !== 'All'
                ? `No ${selectedCategory.toLowerCase()} batches are currently available across Hubs.`
                : 'No available resources found matching your search criteria.'
            }
            action={
              selectedCategory !== 'All' || searchQuery ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                >
                  Clear Filters
                </Button>
              ) : (
                <Button variant="primary" size="md" onClick={() => navigate('/donate')}>
                  Contribute Resources Now
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '24px'
          }}
        >
          {mappedResources.map((res) => (
            <div
              key={res.id}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                border: '1px solid #E1E7E2',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
            >
              {/* Top Image or 3D Illustrated Area */}
              <div
                style={{
                  height: '170px',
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
                    objectFit: 'cover'
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    backgroundColor: '#E2EDE6',
                    color: '#2F6B48',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    border: '1px solid #E1E7E2'
                  }}
                >
                  ● Available
                </span>
              </div>

              {/* Card Content */}
              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', flex: 1, gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#26372F', margin: '0 0 4px 0' }}>
                    {res.title}
                  </h3>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#214B3D' }}>
                    {res.portions}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#68766E' }}>
                  <MapPin size={14} color="#214B3D" />
                  <span>{res.point} {res.hubAddress ? `• ${res.hubAddress}` : ''}</span>
                </div>

                {/* View Resource Button */}
                <div style={{ marginTop: 'auto', paddingTop: '10px' }}>
                  <Button
                    variant="primary"
                    size="md"
                    fullWidth
                    onClick={() => navigate(`/explore/${res.id}`)}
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
                    <span>View Resource</span>
                    <ArrowRight size={14} />
                  </Button>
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
