import { describe, expect, it, vi } from 'vitest';
import { NotFoundError, ValidationError, type BankDetails, type FetchLike } from '@ifsc/shared';
import { createIfscRepository } from '../src/lib/repository';

const bank: BankDetails = {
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

const razorpayPayload = {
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
  CENTRE: 'Mumbai',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('createIfscRepository', () => {
  it('uses the gateway when it answers', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: bank, meta: { source: 'gateway', timestamp: 'now' } }),
    );
    const repo = createIfscRepository({
      gatewayUrl: 'http://gateway:4000',
      fetchImpl: fetchImpl as unknown as FetchLike,
    });
    const result = await repo.lookup('hdfc0000001');
    expect(result.source).toBe('gateway');
    expect(result.data.bank).toBe('HDFC Bank');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://gateway:4000/api/ifsc/HDFC0000001',
      expect.anything(),
    );
  });

  it('falls back to the Razorpay API when the gateway is unreachable', async () => {
    const fetchImpl = vi.fn(async (input: string) => {
      if (input.startsWith('http://gateway')) throw new TypeError('connection refused');
      return jsonResponse(razorpayPayload);
    });
    const repo = createIfscRepository({
      gatewayUrl: 'http://gateway:4000',
      fetchImpl: fetchImpl as unknown as FetchLike,
    });
    const result = await repo.lookup('HDFC0000001');
    expect(result.source).toBe('razorpay-direct');
    expect(result.data.ifsc).toBe('HDFC0000001');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl).toHaveBeenLastCalledWith(
      'https://ifsc.razorpay.com/HDFC0000001',
      expect.anything(),
    );
  });

  it('falls back when the gateway returns a server error', async () => {
    const fetchImpl = vi.fn(async (input: string) => {
      if (input.startsWith('http://gateway')) return jsonResponse({ error: {} }, 503);
      return jsonResponse(razorpayPayload);
    });
    const repo = createIfscRepository({
      gatewayUrl: 'http://gateway:4000',
      fetchImpl: fetchImpl as unknown as FetchLike,
    });
    await expect(repo.lookup('HDFC0000001')).resolves.toMatchObject({ source: 'razorpay-direct' });
  });

  it('does not fall back for a not-found answer from the gateway', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ error: { code: 'NOT_FOUND', message: 'missing' } }, 404),
    );
    const repo = createIfscRepository({
      gatewayUrl: 'http://gateway:4000',
      fetchImpl: fetchImpl as unknown as FetchLike,
    });
    await expect(repo.lookup('HDFC0000001')).rejects.toBeInstanceOf(NotFoundError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('queries Razorpay directly when no gateway URL is configured', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(razorpayPayload));
    const repo = createIfscRepository({ fetchImpl: fetchImpl as unknown as FetchLike });
    const result = await repo.lookup('HDFC0000001');
    expect(result.source).toBe('razorpay-direct');
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://ifsc.razorpay.com/HDFC0000001',
      expect.anything(),
    );
  });

  it('rejects invalid codes before any network call', async () => {
    const fetchImpl = vi.fn();
    const repo = createIfscRepository({
      gatewayUrl: 'http://gateway:4000',
      fetchImpl: fetchImpl as unknown as FetchLike,
    });
    await expect(repo.lookup('BAD')).rejects.toBeInstanceOf(ValidationError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
