import { describe, expect, it, vi } from 'vitest';
import {
  NotFoundError,
  RazorpayIfscClient,
  UpstreamError,
  UpstreamTimeoutError,
  ValidationError,
  createLogger,
  toBankDetails,
} from '../src/index.js';

const samplePayload = {
  IFSC: 'HDFC0000001',
  BANK: 'HDFC Bank',
  BRANCH: 'Mumbai',
  ADDRESS: '1 Main Road',
  CITY: 'Mumbai',
  STATE: 'Maharashtra',
  DISTRICT: 'Mumbai',
  CONTACT: '1234',
  MICR: '400240002',
  RTGS: true,
  NEFT: true,
  IMPS: true,
  UPI: true,
  SWIFT: 'HDFCINBB',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const silentLogger = createLogger({ name: 'test', level: 'silent' });

describe('toBankDetails', () => {
  it('fills missing fields with safe defaults', () => {
    const details = toBankDetails({ IFSC: 'HDFC0000001', BANK: 'HDFC Bank' });
    expect(details.bank).toBe('HDFC Bank');
    expect(details.branch).toBe('');
    expect(details.rtgs).toBe(false);
    expect(details.centre).toBe('');
  });
});

describe('RazorpayIfscClient', () => {
  it('returns normalized bank details', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(samplePayload));
    const client = new RazorpayIfscClient({ fetchImpl, logger: silentLogger });
    const details = await client.lookup('hdfc0000001');
    expect(details.bank).toBe('HDFC Bank');
    expect(details.ifsc).toBe('HDFC0000001');
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://ifsc.razorpay.com/HDFC0000001',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('rejects invalid codes before calling the network', async () => {
    const fetchImpl = vi.fn();
    const client = new RazorpayIfscClient({ fetchImpl, logger: silentLogger });
    await expect(client.lookup('BAD')).rejects.toBeInstanceOf(ValidationError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('maps 404 to NotFoundError', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, 404));
    const client = new RazorpayIfscClient({ fetchImpl, logger: silentLogger });
    await expect(client.lookup('HDFC0000001')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('maps non-OK responses to UpstreamError', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, 500));
    const client = new RazorpayIfscClient({ fetchImpl, logger: silentLogger });
    await expect(client.lookup('HDFC0000001')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('maps unexpected payloads to UpstreamError', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ nope: true }));
    const client = new RazorpayIfscClient({ fetchImpl, logger: silentLogger });
    await expect(client.lookup('HDFC0000001')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('maps network errors to UpstreamError', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('network down');
    });
    const client = new RazorpayIfscClient({ fetchImpl, logger: silentLogger });
    await expect(client.lookup('HDFC0000001')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('maps aborts to UpstreamTimeoutError', async () => {
    const fetchImpl = vi.fn(
      (_input: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const error = new Error('aborted');
            error.name = 'AbortError';
            reject(error);
          });
        }),
    );
    const client = new RazorpayIfscClient({ fetchImpl, timeoutMs: 5, logger: silentLogger });
    await expect(client.lookup('HDFC0000001')).rejects.toBeInstanceOf(UpstreamTimeoutError);
  });
});
