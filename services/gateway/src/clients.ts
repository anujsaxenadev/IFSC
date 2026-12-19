import {
  ErrorEnvelopeSchema,
  GatewayIfscResponseSchema,
  LookupResponseSchema,
  NotFoundError,
  UpstreamError,
  UpstreamTimeoutError,
  ValidateIfscResponseSchema,
  ValidationError,
  type BankDetails,
  type FetchLike,
  type IfscLookupPort,
  type IfscValidatorPort,
  type RequestOptions,
  type ValidateIfscResponse,
} from '@ifsc/shared';

export interface HttpClientOptions {
  baseUrl: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  serviceName: string;
}

async function getJson(
  options: HttpClientOptions,
  path: string,
  requestOptions?: RequestOptions,
): Promise<unknown> {
  const fetchImpl =
    options.fetchImpl ?? ((input: string, init?: RequestInit) => fetch(input, init));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 5000);
  const onExternalAbort = (): void => controller.abort();
  requestOptions?.signal?.addEventListener('abort', onExternalAbort, { once: true });

  let response: Response;
  try {
    response = await fetchImpl(`${options.baseUrl.replace(/\/+$/, '')}${path}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new UpstreamTimeoutError(`${options.serviceName} timed out`);
    }
    throw new UpstreamError(`Could not reach ${options.serviceName}`);
  } finally {
    clearTimeout(timer);
    requestOptions?.signal?.removeEventListener('abort', onExternalAbort);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const envelope = ErrorEnvelopeSchema.safeParse(body);
    const message = envelope.success
      ? envelope.data.error.message
      : `${options.serviceName} returned ${response.status}`;
    const details = envelope.success ? envelope.data.error.details : undefined;
    if (response.status === 400) throw new ValidationError(message, details);
    if (response.status === 404) throw new NotFoundError(message, details);
    if (response.status === 504) throw new UpstreamTimeoutError(message, details);
    throw new UpstreamError(message, { status: response.status });
  }
  return body;
}

/** HTTP adapter for the validation service. */
export class HttpValidationClient implements IfscValidatorPort {
  constructor(private readonly options: HttpClientOptions) {}

  async validate(ifsc: string, requestOptions?: RequestOptions): Promise<ValidateIfscResponse> {
    const body = await getJson(
      this.options,
      `/validate/${encodeURIComponent(ifsc)}`,
      requestOptions,
    );
    const parsed = ValidateIfscResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new UpstreamError(`${this.options.serviceName} returned unexpected data`);
    }
    return parsed.data;
  }
}

/** HTTP adapter for the lookup service. */
export class HttpLookupClient implements IfscLookupPort {
  constructor(private readonly options: HttpClientOptions) {}

  async lookup(ifsc: string, requestOptions?: RequestOptions): Promise<BankDetails> {
    const body = await getJson(this.options, `/lookup/${encodeURIComponent(ifsc)}`, requestOptions);
    const parsed = LookupResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new UpstreamError(`${this.options.serviceName} returned unexpected data`);
    }
    return parsed.data.data;
  }
}

export function parseGatewayResponse(body: unknown) {
  return GatewayIfscResponseSchema.safeParse(body);
}
