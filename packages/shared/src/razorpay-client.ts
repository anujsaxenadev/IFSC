import { RazorpayIfscPayloadSchema, toBankDetails, type BankDetails } from './dto/ifsc.js';
import { normalizeIfsc, validateIfsc } from './domain/ifsc.js';
import { NotFoundError, UpstreamError, UpstreamTimeoutError, ValidationError } from './errors.js';
import type { Logger } from './logger.js';
import type { IfscLookupPort, RequestOptions } from './ports.js';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RazorpayClientOptions {
  baseUrl?: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  logger?: Logger;
}

/** Adapter for the public Razorpay IFSC API. Browser-safe: uses global fetch by default. */
export class RazorpayIfscClient implements IfscLookupPort {
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly logger?: Logger;

  constructor(options: RazorpayClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'https://ifsc.razorpay.com').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? 8000;
    if (options.logger) this.logger = options.logger;
  }

  async lookup(rawIfsc: string, options?: RequestOptions): Promise<BankDetails> {
    const ifsc = normalizeIfsc(rawIfsc);
    const validation = validateIfsc(ifsc);
    if (!validation.valid) {
      throw new ValidationError('Invalid IFSC code', validation.issues);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const external = options?.signal;
    const onExternalAbort = (): void => controller.abort();
    external?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/${encodeURIComponent(ifsc)}`, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      });

      if (response.status === 404) {
        throw new NotFoundError(`No bank details found for IFSC ${ifsc}`);
      }
      if (!response.ok) {
        this.logger?.warn('Razorpay API returned an error', {
          ifsc,
          status: response.status,
        });
        throw new UpstreamError('Razorpay IFSC API returned an error', {
          status: response.status,
        });
      }

      const json: unknown = await response.json();
      const parsed = RazorpayIfscPayloadSchema.safeParse(json);
      if (!parsed.success) {
        throw new UpstreamError('Razorpay IFSC API returned unexpected data');
      }
      return toBankDetails(parsed.data);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        if (external?.aborted) {
          throw new UpstreamTimeoutError('Request was cancelled');
        }
        throw new UpstreamTimeoutError('Razorpay IFSC API timed out');
      }
      if (error instanceof NotFoundError || error instanceof ValidationError) throw error;
      if (error instanceof UpstreamError) throw error;
      this.logger?.error('Razorpay API request failed', { ifsc, err: error });
      throw new UpstreamError('Could not reach Razorpay IFSC API');
    } finally {
      clearTimeout(timer);
      external?.removeEventListener('abort', onExternalAbort);
    }
  }
}
