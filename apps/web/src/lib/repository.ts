import {
  GatewayIfscResponseSchema,
  NotFoundError,
  RazorpayIfscClient,
  UpstreamError,
  UpstreamTimeoutError,
  ValidationError,
  validateIfsc,
  type BankDetails,
  type FetchLike,
} from '@ifsc/shared';

export type LookupSource = 'gateway' | 'razorpay-direct';

export interface LookupResult {
  data: BankDetails;
  source: LookupSource;
}

export interface IfscRepository {
  lookup(ifsc: string, options?: { signal?: AbortSignal }): Promise<LookupResult>;
}

export interface RepositoryOptions {
  gatewayUrl?: string;
  razorpayBaseUrl?: string;
  fetchImpl?: FetchLike;
  gatewayTimeoutMs?: number;
  razorpayTimeoutMs?: number;
}

/**
 * Looks up an IFSC code through the gateway first.
 * When the gateway is unreachable (for example on GitHub Pages), it falls back
 * to the public Razorpay IFSC API so the static site keeps working.
 */
export function createIfscRepository(options: RepositoryOptions = {}): IfscRepository {
  const gatewayUrl = (options.gatewayUrl ?? '').replace(/\/+$/, '');
  const fetchImpl =
    options.fetchImpl ?? ((input: string, init?: RequestInit) => fetch(input, init));
  const gatewayTimeoutMs = options.gatewayTimeoutMs ?? 4000;
  const razorpay = new RazorpayIfscClient({
    baseUrl: options.razorpayBaseUrl ?? 'https://ifsc.razorpay.com',
    fetchImpl,
    timeoutMs: options.razorpayTimeoutMs ?? 8000,
  });

  async function lookupViaGateway(
    ifsc: string,
    options?: { signal?: AbortSignal },
  ): Promise<BankDetails> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), gatewayTimeoutMs);
    const onAbort = (): void => controller.abort();
    options?.signal?.addEventListener('abort', onAbort, { once: true });

    let response: Response;
    try {
      response = await fetchImpl(`${gatewayUrl}/api/ifsc/${encodeURIComponent(ifsc)}`, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new UpstreamTimeoutError('Gateway timed out');
      }
      throw new UpstreamError('Gateway is not reachable');
    } finally {
      clearTimeout(timer);
      options?.signal?.removeEventListener('abort', onAbort);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (response.status === 400) throw new ValidationError('Invalid IFSC code');
    if (response.status === 404) throw new NotFoundError(`No bank details found for IFSC ${ifsc}`);
    if (!response.ok) throw new UpstreamError(`Gateway returned ${response.status}`);

    const parsed = GatewayIfscResponseSchema.safeParse(body);
    if (!parsed.success) throw new UpstreamError('Gateway returned unexpected data');
    return parsed.data.data;
  }

  return {
    async lookup(rawIfsc, requestOptions) {
      const validation = validateIfsc(rawIfsc);
      if (!validation.valid) {
        throw new ValidationError(validation.issues[0]?.message ?? 'Invalid IFSC code');
      }
      const ifsc = validation.ifsc;

      if (gatewayUrl) {
        try {
          const data = await lookupViaGateway(ifsc, requestOptions);
          return { data, source: 'gateway' };
        } catch (error) {
          // Only fall back when the gateway cannot answer. Business errors stay as they are.
          if (error instanceof NotFoundError || error instanceof ValidationError) throw error;
        }
      }

      const data = await razorpay.lookup(ifsc, requestOptions);
      return { data, source: 'razorpay-direct' };
    },
  };
}

export function createDefaultRepository(): IfscRepository {
  return createIfscRepository({
    gatewayUrl: import.meta.env.VITE_GATEWAY_URL ?? '',
    razorpayBaseUrl: import.meta.env.VITE_RAZORPAY_BASE_URL ?? 'https://ifsc.razorpay.com',
  });
}
