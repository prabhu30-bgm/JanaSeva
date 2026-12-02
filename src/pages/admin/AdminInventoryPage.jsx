import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Utensils,
  Shirt,
  BookOpen,
  Package,
  Edit2,
  X,
  Plus,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import apiClient from '../../services/api';

function mapInventoryItem(i) {
  const rawCat = (i.category || 'other').toLowerCase();
  const displayCat =
    rawCat === 'clothing' || rawCat === 'cloth'
      ? 'Clothes'
      : rawCat.charAt(0).toUpperCase() + rawCat.slice(1);

  return {
    id: i.batchId || i._id,
    category: displayCat,
    name: i.subCategory || i.itemName || i.category,
    description: i.description || 'Verified intake batch',
    pointId: i.hubId,
    pointName: i.hubName && i.hubName !== i.hubId ? i.hubName : '',
    quantity: i.qtyAvailable || 0,
    unit: i.unit || 'units',
    status: i.qtyAvailable === 0 ? 'Depleted' : i.qtyAvailable <= 10 ? 'Limited' : 'Available',
    icon: rawCat === 'food' ? Utensils : rawCat === 'clothing' || rawCat === 'cloth' ? Shirt : rawCat === 'books' ? BookOpen : Package,
    color: rawCat === 'food' ? '#15803D' : rawCat === 'clothing' || rawCat === 'cloth' ? '#214B3D' : rawCat === 'books' ? '#2F6B48' : '#166534',
    bgLight: rawCat === 'food' ? '#DCFCE7' : rawCat === 'clothing' || rawCat === 'cloth' ? '#D7E3DA' : rawCat === 'books' ? '#E8F3EC' : '#ECFDF5',
    lastUpdated: 'Live'
  };
}

export function InventoryPage() {
  const [searchParams] = useSearchParams();
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingResource, setEditingResource] = useState(null);

  const [resources, setResources] = useState([]);
  const [hubOptions, setHubOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  const loadInventory = useCallback(async () => {
    try {
      setLoading(true);
      const [invRes, hubsRes] = await Promise.all([
        apiClient.get('/hubs/inventory/all'),
        apiClient.get('/hubs')
      ]);
      const items = invRes.data?.data?.items || [];
      const fetchedHubs = hubsRes.data?.data?.hubs || [];
      const hubNameMap = {};
      fetchedHubs.forEach((h) => {
        hubNameMap[h.hubId] = h.name;
      });
      setHubOptions(fetchedHubs);
      setResources(
        items.map((i) =>
          mapInventoryItem({
            ...i,
            hubName: i.hubName && i.hubName !== i.hubId ? i.hubName : hubNameMap[i.hubId] || ''
          })
        )
      );
      if (fetchedHubs.length > 0) {
        setNewResource((prev) =>
          prev.pointId
            ? prev
            : { ...prev, pointId: fetchedHubs[0].hubId, pointName: fetchedHubs[0].name }
        );
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to load live inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();

    let unsubscribe = null;
    import('../../services/socket').then(({ subscribeToInventory }) => {
      unsubscribe = subscribeToInventory(() => {
        loadInventory();
      });
    }).catch(() => {});

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [loadInventory]);

  // Form state for adding new resource
  const [newResource, setNewResource] = useState({
    category: 'Food',
    name: '',
    description: '',
    pointId: '',
    pointName: '',
    quantity: 1,
    unit: 'portions'
  });

  const categories = ['All', 'Food', 'Clothes', 'Books', 'Other'];

  const handleAddResource = async (e) => {
    e.preventDefault();
    if (!newResource.name || !newResource.pointId) return;

    setSubmitting(true);
    setActionError('');
    setActionSuccess('');
    try {
      const apiCategory =
        newResource.category === 'Clothes'
          ? 'clothing'
          : newResource.category.toLowerCase();

      await apiClient.post('/admin/inventory', {
        category: apiCategory,
        itemName: newResource.name.trim(),
        description: (newResource.description || `${newResource.name} inventory allocation`).trim(),
        hubId: newResource.pointId,
        quantity: Number(newResource.quantity),
        unit: newResource.unit || 'units'
      });

      await loadInventory();
      setShowAddModal(false);
      setActionSuccess(`Added ${newResource.quantity} ${newResource.unit} of ${newResource.name} to ${newResource.pointId}.`);
      setNewResource({
        category: 'Food',
        name: '',
        description: '',
        pointId: hubOptions[0]?.hubId || 'HUB-01',
        pointName: hubOptions[0]?.name || '',
        quantity: 10,
        unit: 'portions'
      });
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to add inventory batch.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateQuantity = async (resId, newQty) => {
    setSubmitting(true);
    setActionError('');
    setActionSuccess('');
    try {
      const qty = Math.max(0, Number(newQty));
      await apiClient.patch(`/admin/inventory/${resId}`, { quantity: qty });
      await loadInventory();
      setEditingResource(null);
      setActionSuccess(`Updated batch ${resId} quantity to ${qty}.`);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to update inventory quantity.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredResources = resources.filter((item) => {
    const matchesCategory =
      activeCategory === 'All' || item.category.toLowerCase() === activeCategory.toLowerCase();
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.pointName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.pointId.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header matching Master Design Showcase Screen 23 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26372F', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Resources
          </h1>
          <p style={{ fontSize: '14px', color: '#68766E', margin: 0 }}>
            Track real-time inventory balances, stock limits, and intake points.
          </p>
        </div>

        <button
          onClick={() => {
            setActionError('');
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
          <span>Add Resource</span>
        </button>
      </div>

      {actionError && (
        <div
          style={{
            backgroundColor: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#991B1B',
            padding: '12px 16px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <AlertCircle size={18} />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          style={{
            backgroundColor: '#DCFCE7',
            border: '1px solid #86EFAC',
            color: '#166534',
            padding: '12px 16px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <CheckCircle2 size={18} />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Category Tabs & Search Bar matching Screen 23 */}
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
        {/* Category Filter Pills matching Master Showcase */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', overflowX: 'auto' }}>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              style={{
                padding: '8px 16px',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: activeCategory === cat ? '#214B3D' : '#F3F6F2',
                color: activeCategory === cat ? '#FFFFFF' : '#68766E',
                transition: 'all 0.15s ease'
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Input */}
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
            placeholder="Search resources..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 14px 8px 40px',
              borderRadius: '9999px',
              border: '1px solid #E1E7E2',
              backgroundColor: '#F3F6F2',
              fontSize: '14px',
              color: '#26372F',
              outline: 'none',
              boxSizing: 'border-box'
            }}
          />
        </div>
      </div>

      {/* Table Card matching Screen 23 */}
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
              <th style={{ padding: '14px 20px', fontSize: '13px', fontWeight: 600, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Resource
              </th>
              <th style={{ padding: '14px 20px', fontSize: '13px', fontWeight: 600, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Point
              </th>
              <th style={{ padding: '14px 20px', fontSize: '13px', fontWeight: 600, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Quantity
              </th>
              <th style={{ padding: '14px 20px', fontSize: '13px', fontWeight: 600, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Status
              </th>
              <th style={{ padding: '14px 20px', fontSize: '13px', fontWeight: 600, color: '#68766E', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredResources.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '40px 20px', textAlign: 'center', color: '#68766E' }}>
                  No resources found in this category.
                </td>
              </tr>
            ) : (
              filteredResources.map((item, idx) => {
                const IconComponent = item.icon;
                const isAvailable = item.status === 'Available';
                const isLimited = item.status === 'Limited';

                return (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: idx === filteredResources.length - 1 ? 'none' : '1px solid #E1E7E2',
                      transition: 'background-color 0.15s ease'
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F3F6F2')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    {/* Resource Name and Icon */}
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div
                          style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '12px',
                            backgroundColor: item.bgLight,
                            color: item.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          <IconComponent size={20} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '14px', color: '#26372F' }}>
                            {item.name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#68766E' }}>
                            {item.description}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Point */}
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span
                          style={{
                            fontFamily: 'monospace',
                            fontWeight: 700,
                            fontSize: '12px',
                            color: '#214B3D',
                            backgroundColor: '#D7E3DA',
                            padding: '2px 8px',
                            borderRadius: '6px'
                          }}
                        >
                          {item.pointId}
                        </span>
                        {item.pointName && (
                          <span style={{ fontSize: '14px', color: '#26372F' }}>
                            {item.pointName}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Quantity */}
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ fontWeight: 700, fontSize: '14px', color: '#26372F' }}>
                        {item.quantity}{' '}
                        <span style={{ fontWeight: 400, fontSize: '12px', color: '#68766E' }}>
                          {item.unit}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#68766E' }}>
                        Updated {item.lastUpdated}
                      </div>
                    </td>

                    {/* Status Pill Badge matching Screen 23 */}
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
                          backgroundColor: isAvailable ? '#D7E3DA' : isLimited ? '#FEF3C7' : '#FEE2E2',
                          color: isAvailable ? '#2F6B48' : isLimited ? '#946200' : '#B42332'
                        }}
                      >
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: isAvailable ? '#2F6B48' : isLimited ? '#946200' : '#B42332'
                          }}
                        />
                        {item.status}
                      </span>
                    </td>

                    {/* Action */}
                    <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                      <button
                        onClick={() => setEditingResource(item)}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '8px',
                          border: '1px solid #E1E7E2',
                          backgroundColor: '#FFFFFF',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: '#26372F',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Quantity Modal */}
      {editingResource && (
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
              maxWidth: '420px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#26372F' }}>
                Adjust Inventory Count
              </h3>
              <button
                onClick={() => setEditingResource(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#68766E' }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: '#68766E', margin: '0 0 16px 0' }}>
              Updating count for <strong>{editingResource.name}</strong> at {editingResource.pointName} ({editingResource.pointId}).
            </p>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '6px' }}>
                Current Quantity ({editingResource.unit})
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() =>
                    setEditingResource({
                      ...editingResource,
                      quantity: Math.max(0, editingResource.quantity - 1)
                    })
                  }
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    backgroundColor: '#F3F6F2',
                    color: '#26372F',
                    fontSize: '18px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  -
                </button>
                <input
                  type="number"
                  value={editingResource.quantity}
                  onChange={(e) =>
                    setEditingResource({
                      ...editingResource,
                      quantity: Math.max(0, parseInt(e.target.value) || 0)
                    })
                  }
                  style={{
                    width: '100px',
                    textAlign: 'center',
                    padding: '8px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    color: '#26372F',
                    fontSize: '16px',
                    fontWeight: 700
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditingResource({
                      ...editingResource,
                      quantity: editingResource.quantity + 1
                    })
                  }
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    backgroundColor: '#F3F6F2',
                    color: '#26372F',
                    fontSize: '18px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  +
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setEditingResource(null)}
                style={{
                  padding: '8px 16px',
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
                type="button"
                onClick={() => handleUpdateQuantity(editingResource.id, editingResource.quantity)}
                style={{
                  padding: '8px 20px',
                  borderRadius: '9999px',
                  border: 'none',
                  backgroundColor: '#214B3D',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Resource Modal */}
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
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#26372F' }}>
                Add New Resource Item
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#68766E' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddResource} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Category
                </label>
                <select
                  value={newResource.category}
                  onChange={(e) => {
                    const cat = e.target.value;
                    let defaultUnit = 'portions';
                    if (cat === 'Clothes') defaultUnit = 'units';
                    if (cat === 'Books') defaultUnit = 'sets';
                    if (cat === 'Other') defaultUnit = 'kits';
                    setNewResource({ ...newResource, category: cat, unit: defaultUnit });
                  }}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    color: '#26372F',
                    backgroundColor: '#FFFFFF',
                    fontSize: '14px',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="Food">Food (Cooked Meals / Perishables)</option>
                  <option value="Clothes">Clothes (Winter Wear / Blankets)</option>
                  <option value="Books">Books (Educational Texts / Novels)</option>
                  <option value="Other">Other (Hygiene & First Aid Kits)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Resource Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cooked meal packets"
                  value={newResource.name}
                  onChange={(e) => setNewResource({ ...newResource, name: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    color: '#26372F',
                    backgroundColor: '#FFFFFF',
                    fontSize: '14px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                  Assigned JanaSeva Point
                </label>
                <select
                  required
                  value={newResource.pointId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const found = hubOptions.find((h) => h.hubId === id);
                    setNewResource({ ...newResource, pointId: id, pointName: found?.name || id });
                  }}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E1E7E2',
                    color: '#26372F',
                    backgroundColor: '#FFFFFF',
                    fontSize: '14px',
                    boxSizing: 'border-box'
                  }}
                >
                  {hubOptions.length > 0 ? (
                    hubOptions.map((h) => (
                      <option key={h.hubId} value={h.hubId}>
                        {h.hubId} ({h.name})
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="HUB-01">HUB-01</option>
                      <option value="HUB-02">HUB-02</option>
                      <option value="HUB-03">HUB-03</option>
                      <option value="HUB-04">HUB-04</option>
                    </>
                  )}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newResource.quantity}
                    onChange={(e) => setNewResource({ ...newResource, quantity: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      color: '#26372F',
                      backgroundColor: '#FFFFFF',
                      fontSize: '14px',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                    Unit of Measurement
                  </label>
                  <input
                    type="text"
                    value={newResource.unit}
                    onChange={(e) => setNewResource({ ...newResource, unit: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E1E7E2',
                      color: '#26372F',
                      backgroundColor: '#FFFFFF',
                      fontSize: '14px',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    padding: '10px 16px',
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
                  style={{
                    padding: '10px 20px',
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: '#214B3D',
                    color: '#FFFFFF',
                    fontSize: '14px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Save Resource
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
export default InventoryPage;
