import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createLogger } from '@ifsc/shared';
import { createApp } from '../src/app.js';
import { createIfscValidationService } from '../src/service.js';

const logger = createLogger({ name: 'validation-test', level: 'silent' });
const app = createApp({ logger, validationService: createIfscValidationService() });

describe('validation service', () => {
  it('reports a healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', service: 'validation' });
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('validates a code through GET /validate/:ifsc', async () => {
    const res = await request(app).get('/validate/hdfc0000001');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      valid: true,
      ifsc: 'HDFC0000001',
      parts: { bankCode: 'HDFC', zero: '0', branchCode: '000001' },
      issues: [],
    });
  });

  it('rejects a malformed code with 400 and structured error', async () => {
    const res = await request(app).get('/validate/NOPE');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeInstanceOf(Array);
  });

  it('validates a code through POST /validate', async () => {
    const res = await request(app).post('/validate').send({ ifsc: 'icic0abc123' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ valid: true, ifsc: 'ICIC0ABC123' });
  });

  it('rejects a missing ifsc field on POST', async () => {
    const res = await request(app).post('/validate').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('rejects malformed JSON bodies', async () => {
    const res = await request(app)
      .post('/validate')
      .set('content-type', 'application/json')
      .send('{"ifsc":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns a structured 404 for unknown routes', async () => {
    const res = await request(app).get('/unknown');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
