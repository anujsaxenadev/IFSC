import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  NotFoundError,
  UpstreamError,
  createLogger,
  type BankDetails,
  type IfscLookupPort,
} from '@ifsc/shared';
import { createApp } from '../src/app.js';
import { CachingLookupClient } from '../src/cache.js';

const logger = createLogger({ name: 'lookup-test', level: 'silent' });

const details: BankDetails = {
  ifsc: 'HDFC0000001',
  bank: 'HDFC Bank',
  branch: 'Mumbai',
  address: '1 Main Road',
  city: 'Mumbai',
  state: 'Maharashtra',
  district: 'Mumbai',
  contact: '1234',
  micr: '400240002',
  rtgs: true,
  neft: true,
  imps: true,
  upi: true,
  swift: 'HDFCINBB',
  centre: 'Mumbai',
};

function fakeLookup(impl: IfscLookupPort['lookup']): IfscLookupPort {
  return { lookup: impl };
}

describe('lookup service', () => {
  it('returns bank details with metadata', async () => {
    const lookup = fakeLookup(vi.fn(async () => details));
    const app = createApp({ logger, lookup, now: () => new Date('2026-01-01T00:00:00.000Z') });
    const res = await request(app).get('/lookup/hdfc0000001');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: details,
      meta: { source: 'lookup', timestamp: '2026-01-01T00:00:00.000Z' },
    });
    expect(lookup.lookup).toHaveBeenCalledWith('HDFC0000001');
  });

  it('rejects invalid codes with 400 and does not call upstream', async () => {
    const lookup = fakeLookup(vi.fn());
    const app = createApp({ logger, lookup });
    const res = await request(app).get('/lookup/BAD');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(lookup.lookup).not.toHaveBeenCalled();
  });

  it('maps not-found errors to 404', async () => {
    const lookup = fakeLookup(
      vi.fn(async () => {
        throw new NotFoundError('No bank details found');
      }),
    );
    const app = createApp({ logger, lookup });
    const res = await request(app).get('/lookup/HDFC0000001');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('maps upstream failures to 502', async () => {
    const lookup = fakeLookup(
      vi.fn(async () => {
        throw new UpstreamError('upstream down');
      }),
    );
    const app = createApp({ logger, lookup });
    const res = await request(app).get('/lookup/HDFC0000001');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });
});

describe('CachingLookupClient', () => {
  it('serves repeat lookups from cache until the TTL expires', async () => {
    let now = 1000;
    const inner = fakeLookup(vi.fn(async () => details));
    const cache = new CachingLookupClient(inner, { ttlMs: 100, maxEntries: 10, now: () => now });

    await cache.lookup('hdfc0000001');
    await cache.lookup('HDFC0000001');
    expect(inner.lookup).toHaveBeenCalledTimes(1);

    now = 1200;
    await cache.lookup('HDFC0000001');
    expect(inner.lookup).toHaveBeenCalledTimes(2);
  });

  it('evicts the oldest entry when full', async () => {
    const inner = fakeLookup(vi.fn(async (code) => ({ ...details, ifsc: code })));
    const cache = new CachingLookupClient(inner, { ttlMs: 1000, maxEntries: 2 });

    await cache.lookup('HDFC0000001');
    await cache.lookup('HDFC0000002');
    await cache.lookup('HDFC0000003');
    expect(cache.size()).toBe(2);

    await cache.lookup('HDFC0000001');
    expect(inner.lookup).toHaveBeenCalledTimes(4);
  });
});
