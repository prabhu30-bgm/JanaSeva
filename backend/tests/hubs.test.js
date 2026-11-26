import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import connectDB, { disconnectDB } from '../src/config/db.js';

describe('Hubs & Catalogue Endpoints', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  it('GET /api/hubs/stats/public should return aggregated live metrics', async () => {
    const res = await request(app).get('/api/hubs/stats/public');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const stats = res.body.data.stats;
    expect(stats.activeHubs).toBeGreaterThanOrEqual(1);
    expect(stats.availableStock).toBeGreaterThanOrEqual(1);
    expect(stats.verifiedVolunteers).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/hubs should return seeded hubs', async () => {
    const res = await request(app).get('/api/hubs');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.hubs.length).toBeGreaterThanOrEqual(4);
    expect(res.body.data.total).toBeGreaterThanOrEqual(4);
  });

  it('GET /api/hubs/:hubId/inventory should return available inventory for that hub', async () => {
    const res = await request(app).get('/api/hubs/HUB-01/inventory');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.hubId).toBe('HUB-01');
    expect(Array.isArray(res.body.data.items)).toBe(true);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/catalogue/categories should return all authoritative categories', async () => {
    const res = await request(app).get('/api/catalogue/categories');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const categories = res.body.data.categories;
    expect(categories.length).toBe(4);
    const ids = categories.map((c) => c.id || c.categoryId);
    expect(ids).toContain('food');
    expect(ids).toContain('cloth');
    expect(ids).toContain('books');
    expect(ids).toContain('other');
  });
});

