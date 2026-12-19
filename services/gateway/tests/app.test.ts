import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  NotFoundError,
  UpstreamError,
  createLogger,
  type BankDetails,
  type IfscLookupPort,
  type IfscValidatorPort,
} from '@ifsc/shared';
import { createApp } from '../src/app.js';
import { HttpLookupClient, HttpValidationClient } from '../src/clients.js';
import { createIfscGatewayService } from '../src/service.js';

const logger = createLogger({ name: 'gateway-test', level: 'silent' });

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

function buildApp(overrides?: { validator?: IfscValidatorPort; lookup?: IfscLookupPort }) {
  const validator: IfscValidatorPort = overrides?.validator ?? {
    validate: vi.fn(async (ifsc: string) => ({
      valid: true,
      ifsc,
      parts: { bankCode: ifsc.slice(0, 4), zero: '0' as const, branchCode: ifsc.slice(5) },
      issues: [],
    })),
  };
  const lookup: IfscLookupPort = overrides?.lookup ?? {
    lookup: vi.fn(async () => details),
  };
  const gatewayService = createIfscGatewayService({ validator, lookup });
  return {
    app: createApp({
      logger,
      gatewayService,
      allowedOrigins: ['https://example.github.io'],
      now: () => new Date('2026-01-01T00:00:00.000Z'),
    }),
    validator,
    lookup,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('gateway service', () => {
  it('validates then looks up an IFSC code', async () => {
    const { app, validator, lookup } = buildApp();
    const res = await request(app)
      .get('/api/ifsc/hdfc0000001')
      .set('origin', 'https://example.github.io');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: details,
      meta: { source: 'gateway', timestamp: '2026-01-01T00:00:00.000Z' },
    });
    expect(res.headers['access-control-allow-origin']).toBe('https://example.github.io');
    expect(res.headers['cache-control']).toContain('max-age=300');
    expect(validator.validate).toHaveBeenCalledWith('HDFC0000001', undefined);
    expect(lookup.lookup).toHaveBeenCalledWith('HDFC0000001', undefined);
  });

  it('rejects a malformed IFSC code without calling downstream services', async () => {
    const { app, validator, lookup } = buildApp();
    const res = await request(app).get('/api/ifsc/BAD');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(validator.validate).not.toHaveBeenCalled();
    expect(lookup.lookup).not.toHaveBeenCalled();
  });

  it('stops when the validation service reports an invalid code', async () => {
    const { app, lookup } = buildApp({
      validator: {
        validate: vi.fn(async () => ({
          valid: false,
          ifsc: 'HDFC0000001',
          parts: null,
          issues: [{ field: 'ifsc' as const, message: 'Bad format' }],
        })),
      },
    });
    const res = await request(app).get('/api/ifsc/HDFC0000001');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Bad format');
    expect(lookup.lookup).not.toHaveBeenCalled();
  });

  it('returns 404 when the IFSC code does not exist', async () => {
    const { app } = buildApp({
      lookup: {
        lookup: vi.fn(async () => {
          throw new NotFoundError('No bank details found for IFSC HDFC0000001');
        }),
      },
    });
    const res = await request(app).get('/api/ifsc/HDFC0000001');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 502 when a downstream service fails', async () => {
    const { app } = buildApp({
      lookup: {
        lookup: vi.fn(async () => {
          throw new UpstreamError('lookup service is down');
        }),
      },
    });
    const res = await request(app).get('/api/ifsc/HDFC0000001');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });

  it('answers CORS preflight requests', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .options('/api/ifsc/HDFC0000001')
      .set('origin', 'https://example.github.io');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-methods']).toContain('GET');
  });
});

describe('gateway HTTP clients', () => {
  it('validates through the validation service', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ valid: true, ifsc: 'HDFC0000001', parts: null, issues: [] }),
    );
    const client = new HttpValidationClient({
      baseUrl: 'http://validation',
      serviceName: 'validation',
      fetchImpl,
    });
    const result = await client.validate('HDFC0000001');
    expect(result.valid).toBe(true);
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://validation/validate/HDFC0000001',
      expect.anything(),
    );
  });

  it('unwraps lookup responses and maps errors', async () => {
    const okFetch = vi.fn(async () =>
      jsonResponse({ data: details, meta: { source: 'lookup', timestamp: 'now' } }),
    );
    const lookup = new HttpLookupClient({
      baseUrl: 'http://lookup/',
      serviceName: 'lookup',
      fetchImpl: okFetch,
    });
    await expect(lookup.lookup('HDFC0000001')).resolves.toEqual(details);

    const notFound = new HttpLookupClient({
      baseUrl: 'http://lookup',
      serviceName: 'lookup',
      fetchImpl: vi.fn(async () =>
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'missing' } }, 404),
      ),
    });
    await expect(notFound.lookup('HDFC0000001')).rejects.toBeInstanceOf(NotFoundError);

    const down = new HttpLookupClient({
      baseUrl: 'http://lookup',
      serviceName: 'lookup',
      fetchImpl: vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    });
    await expect(down.lookup('HDFC0000001')).rejects.toBeInstanceOf(UpstreamError);
  });
});
