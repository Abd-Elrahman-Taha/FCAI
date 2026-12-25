/**
 * Centralized Shared HTTP API Client
 *
 * Single transport layer for all backend REST communication:
 * - Reads base URL from environment configuration (`config.apiBaseUrl`)
 * - Injects `Authorization: Bearer <token>` from centralized in-memory `authSession`
 * - Parses standard backend `ApiResponse<T>` envelopes & validates `success`
 * - Preserves HTTP status codes, backend messages, and field-level validation errors
 * - Single-flight automatic token refresh on 401 with refresh-token rotation
 * - Retries original request at most once after refresh; prevents refresh loops
 * - Treats 403 as a permission error without clearing the session
 */

import { config } from '../config/env';
import type { ApiResponse, QueryParamValue, RequestOptions } from '../types/api/common.types';
import type { RefreshTokenResponse } from '../types/api/auth.types';
import { AUTH_ENDPOINTS } from './endpoints';
import { authSession } from './authSession';
import { getActiveLanguage } from '../i18n/languageStore';
import { humanizeErrorMessage, humanizeValidationMessage } from '../i18n/errorHumanizer';

function extractErrorCode(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  if (typeof payload.errorCode === 'string' && payload.errorCode.trim()) {
    return payload.errorCode.trim();
  }
  if (typeof payload.code === 'string' && payload.code.trim()) {
    return payload.code.trim();
  }
  if (isRecord(payload.data)) {
    if (typeof payload.data.errorCode === 'string' && payload.data.errorCode.trim()) {
      return payload.data.errorCode.trim();
    }
    if (typeof payload.data.code === 'string' && payload.data.code.trim()) {
      return payload.data.code.trim();
    }
  }
  // Inspect structured error dictionaries such as { errors: { CONFIRMATION_REQUIRED: [...] } }
  if (isRecord(payload.errors)) {
    const keys = Object.keys(payload.errors);
    const machineKey = keys.find(k => /^[A-Z][A-Z0-9_]{2,}$/.test(k));
    if (machineKey) return machineKey;
  }
  return null;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly errors: Record<string, string[]> | null;
  public readonly data: unknown;
  public readonly isNetworkError: boolean;
  public readonly rawMessage: string;
  public readonly errorCode: string | null;

  constructor(
    message: string,
    status: number = 0,
    errors: Record<string, string[]> | null = null,
    data: unknown = null,
    isNetworkError: boolean = false,
    errorCode: string | null = null
  ) {
    const friendly = humanizeErrorMessage(message, status, isNetworkError);
    super(friendly);
    this.name = 'ApiError';
    this.rawMessage = message;
    this.status = status;
    this.errors = errors;
    this.data = data;
    this.isNetworkError = isNetworkError;
    this.errorCode = errorCode ?? extractErrorCode(data);
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  /**
   * Case-insensitively retrieves user-friendly localized validation errors for a field name or nested path
   * (e.g. "name", "StartDate", "levels[0].toCredits").
   */
  public getFieldErrors(fieldName: string): string[] {
    if (!this.errors) return [];
    const target = fieldName.toLowerCase();
    const collected: string[] = [];

    for (const [key, messages] of Object.entries(this.errors)) {
      const normalizedKey = key.toLowerCase();
      if (
        normalizedKey === target ||
        normalizedKey.endsWith(`.${target}`) ||
        normalizedKey.replace(/^\$\./, '') === target
      ) {
        collected.push(...messages.map(m => humanizeValidationMessage(m, key)));
      }
    }
    return collected;
  }

  /** Returns all validation error messages flattened and humanized for banner summaries */
  public getAllValidationMessages(): string[] {
    if (!this.errors) return [];
    const out: string[] = [];
    for (const [key, messages] of Object.entries(this.errors)) {
      for (const m of messages) {
        out.push(humanizeValidationMessage(m, key));
      }
    }
    return out;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractValidationErrors(payload: unknown): Record<string, string[]> | null {
  if (!isRecord(payload)) return null;
  const rawErrors = payload.errors;
  if (!isRecord(rawErrors)) return null;

  const normalized: Record<string, string[]> = {};
  for (const [key, val] of Object.entries(rawErrors)) {
    if (Array.isArray(val)) {
      const msgs = val.filter((item): item is string => typeof item === 'string');
      if (msgs.length > 0) normalized[key] = msgs;
    } else if (typeof val === 'string') {
      normalized[key] = [val];
    }
  }
  return Object.keys(normalized).length > 0 ? normalized : null;
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (isRecord(payload)) {
    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message.trim();
    }
    if (typeof payload.title === 'string' && payload.title.trim()) {
      return payload.title.trim();
    }
    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      return payload.detail.trim();
    }
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error.trim();
    }
  }
  if (typeof payload === 'string' && payload.trim()) {
    return payload.trim();
  }

  return humanizeErrorMessage(undefined, status, false);
}

const SENSITIVE_KEY_PATTERN = /password|token|secret|authorization/i;

function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(item => redactSensitive(item, depth + 1));
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? '[REDACTED]' : redactSensitive(v, depth + 1);
    }
    return out;
  }
  return value;
}

function sanitizeBodyForLog(body: BodyInit | null | undefined): unknown {
  if (body === undefined || body === null) return undefined;
  if (typeof body === 'string') {
    try {
      return redactSensitive(JSON.parse(body));
    } catch {
      return body.length > 500 ? `${body.slice(0, 500)}…` : body;
    }
  }
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const out: Record<string, unknown> = {};
    body.forEach((val, key) => {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else if (typeof Blob !== 'undefined' && val instanceof Blob) {
        out[key] = `[File ${(val as File).name || ''} (${val.size} bytes)]`;
      } else {
        out[key] = val;
      }
    });
    return out;
  }
  return '[Binary / Stream Body]';
}

function buildRealErrorSummary(error: ApiError, rawResponse: unknown): string {
  const parts: string[] = [];
  if (error.errorCode) parts.push(`[${error.errorCode}]`);
  if (error.rawMessage) parts.push(error.rawMessage);

  if (error.errors) {
    const fieldLines = Object.entries(error.errors).map(
      ([field, msgs]) => `${field}: ${msgs.join('; ')}`
    );
    if (fieldLines.length > 0) {
      parts.push(fieldLines.join(' | '));
    }
  } else if (isRecord(rawResponse)) {
    const detail =
      typeof rawResponse.detail === 'string' && rawResponse.detail.trim() && rawResponse.detail.trim() !== error.rawMessage
        ? rawResponse.detail.trim()
        : null;
    if (detail) parts.push(detail);
  }

  return parts.join(' | ') || 'Unknown backend error';
}

function logRealApiError(params: {
  method: string;
  url: string;
  error: ApiError;
  rawResponse: unknown;
  requestBody?: BodyInit | null;
  originalError?: unknown;
}): void {
  const { method, url, error, rawResponse, requestBody, originalError } = params;
  const statusLabel = error.status > 0 ? `HTTP ${error.status}` : 'NETWORK ERROR';
  const summary = buildRealErrorSummary(error, rawResponse);
  const sanitizedPayload = sanitizeBodyForLog(requestBody);

  console.error(`[API REAL ERROR] ${method} ${url} -> ${statusLabel} | ${summary}`, {
    method,
    url,
    status: error.status,
    errorCode: error.errorCode,
    realMessage: error.rawMessage,
    rawValidationErrors: error.errors,
    rawResponse,
    ...(sanitizedPayload !== undefined ? { requestPayload: sanitizedPayload } : {}),
    uiMessage: error.message,
    ...(originalError !== undefined ? { originalError } : {}),
  });
}

function isApiEnvelope<T>(payload: unknown): payload is ApiResponse<T> {
  return isRecord(payload) && typeof payload.success === 'boolean' && 'data' in payload;
}

const NON_REFRESHABLE_PATHS = new Set<string>([
  AUTH_ENDPOINTS.LOGIN,
  AUTH_ENDPOINTS.REFRESH,
  AUTH_ENDPOINTS.FORGOT_PASSWORD,
  AUTH_ENDPOINTS.VERIFY_RESET_TOKEN,
  AUTH_ENDPOINTS.RESET_PASSWORD,
]);

interface InternalRequestOptions extends RequestOptions {
  _retried?: boolean;
}

export class ApiClient {
  private baseUrl: string;
  /** Single-flight lock so concurrent 401s trigger only ONE /auth/refresh call */
  private refreshPromise: Promise<boolean> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  public setBaseUrl(url: string): void {
    this.baseUrl = url.replace(/\/+$/, '');
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  private isRefreshExcluded(endpoint: string): boolean {
    const cleanPath = `/${endpoint.split('?')[0].replace(/^\/+/, '')}`.toLowerCase();
    return NON_REFRESHABLE_PATHS.has(cleanPath);
  }

  private buildUrl(endpoint: string, params?: Record<string, QueryParamValue>): string {
    let url = endpoint.startsWith('http://') || endpoint.startsWith('https://')
      ? endpoint
      : `${this.baseUrl}/${endpoint.replace(/^\/+/, '')}`;

    if (params) {
      const searchParams = new URLSearchParams();
      for (const [key, val] of Object.entries(params)) {
        if (val !== undefined && val !== null && val !== '') {
          searchParams.append(key, String(val));
        }
      }
      const qs = searchParams.toString();
      if (qs) {
        url += (url.includes('?') ? '&' : '?') + qs;
      }
    }

    return url;
  }

  /**
   * Executes a single-flight token refresh with token rotation.
   * Multiple concurrent callers share the same in-flight promise.
   */
  private async refreshAccessToken(): Promise<boolean> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const currentAccessToken = authSession.getAccessToken();
    const currentRefreshToken = authSession.getRefreshToken();

    if (!currentAccessToken || !currentRefreshToken) {
      return false;
    }

    this.refreshPromise = (async (): Promise<boolean> => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), config.requestTimeoutMs);

      try {
        const url = this.buildUrl(AUTH_ENDPOINTS.REFRESH);
        const refreshHeaders = new Headers({
          Accept: 'application/json',
          'Accept-Language': getActiveLanguage(),
          'Content-Type': 'application/json',
        });
        const response = await fetch(url, {
          method: 'POST',
          headers: refreshHeaders,
          body: JSON.stringify({
            accessToken: currentAccessToken,
            refreshToken: currentRefreshToken,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const refreshErrPayload: unknown = await response.json().catch(async () => response.text().catch(() => null));
          const refreshErr = new ApiError(
            extractErrorMessage(refreshErrPayload, response.status),
            response.status,
            extractValidationErrors(refreshErrPayload),
            refreshErrPayload,
            false
          );
          logRealApiError({
            method: 'POST',
            url,
            error: refreshErr,
            rawResponse: refreshErrPayload,
          });
          return false;
        }

        const parsed: unknown = await response.json().catch(() => null);
        if (!isApiEnvelope<RefreshTokenResponse>(parsed) || !parsed.success || !parsed.data) {
          console.error(`[API REAL ERROR] POST ${url} -> Invalid refresh envelope`, { rawResponse: parsed });
          return false;
        }

        const { token, refreshToken, expiresAt } = parsed.data;
        if (!token || !refreshToken) {
          return false;
        }

        // Rotate BOTH tokens atomically in memory
        authSession.updateTokens({ token, refreshToken, expiresAt });
        return true;
      } catch (refreshErr: unknown) {
        clearTimeout(timeoutId);
        console.error('[API REAL ERROR] POST /auth/refresh failed:', refreshErr);
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private handleSessionExpired(): void {
    const hadSession = Boolean(authSession.getAccessToken() || authSession.getRefreshToken());
    authSession.clear();
    if (hadSession && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fcai:unauthorized'));
    }
  }

  /**
   * Core HTTP dispatcher returning the full backend ApiResponse<T> envelope.
   */
  public async requestEnvelope<T>(
    endpoint: string,
    options: InternalRequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const {
      params,
      timeoutMs = config.requestTimeoutMs,
      headers: customHeaders,
      skipAuth = false,
      skipAuthRefresh = false,
      _retried = false,
      ...fetchOptions
    } = options;

    const url = this.buildUrl(endpoint, params);
    const method = (fetchOptions.method || 'GET').toUpperCase();

    const headers = new Headers(customHeaders);
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (!headers.has('Accept-Language')) {
      headers.set('Accept-Language', getActiveLanguage());
    }

    if (!skipAuth) {
      const token = authSession.getAccessToken();
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;
    if (!isFormData && fetchOptions.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    if (config.enableApiLogging) {
      console.info(`[API] ${method} ${url}`);
    }

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        method,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (config.enableApiLogging) {
        console.info(`[API] ${method} ${url} -> ${response.status}`);
      }

      // Parse response payload safely
      let parsed: unknown = null;
      const contentType = response.headers.get('content-type') || '';
      if (response.status !== 204) {
        if (contentType.includes('application/json')) {
          parsed = await response.json().catch(() => null);
        } else {
          const text = await response.text().catch(() => '');
          if (text) {
            try {
              parsed = JSON.parse(text);
            } catch {
              parsed = text;
            }
          }
        }
      }

      // Centralized 401 Unauthorized handling with single-flight refresh & single retry
      if (response.status === 401) {
        const canRefresh =
          !skipAuth &&
          !skipAuthRefresh &&
          !_retried &&
          !this.isRefreshExcluded(endpoint);

        if (canRefresh) {
          const refreshed = await this.refreshAccessToken();
          if (refreshed) {
            // Strip any stale Authorization header from customHeaders before retrying once
            const retryHeaders = new Headers(customHeaders);
            retryHeaders.delete('Authorization');
            return this.requestEnvelope<T>(endpoint, {
              ...options,
              headers: retryHeaders,
              _retried: true,
            });
          }
          this.handleSessionExpired();
        } else if (!this.isRefreshExcluded(endpoint) && !skipAuth) {
          this.handleSessionExpired();
        }

        const message = extractErrorMessage(parsed, 401);
        const validationErrors = extractValidationErrors(parsed);
        const apiErr = new ApiError(message, 401, validationErrors, parsed, false);
        logRealApiError({ method, url, error: apiErr, rawResponse: parsed, requestBody: fetchOptions.body });
        throw apiErr;
      }

      // Centralized 403 Forbidden handling (do NOT clear session or redirect to login)
      if (response.status === 403) {
        const message = extractErrorMessage(parsed, 403);
        const validationErrors = extractValidationErrors(parsed);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('fcai:forbidden', { detail: { message } })
          );
        }
        const apiErr = new ApiError(message, 403, validationErrors, parsed, false);
        logRealApiError({ method, url, error: apiErr, rawResponse: parsed, requestBody: fetchOptions.body });
        throw apiErr;
      }

      // Other non-2xx HTTP statuses (400, 404, 409, 422, 500, etc.)
      if (!response.ok) {
        const message = extractErrorMessage(parsed, response.status);
        const validationErrors = extractValidationErrors(parsed);
        const apiErr = new ApiError(message, response.status, validationErrors, parsed, false);
        logRealApiError({ method, url, error: apiErr, rawResponse: parsed, requestBody: fetchOptions.body });
        throw apiErr;
      }

      // Validate backend standard ApiResponse<T> envelope
      if (isApiEnvelope<T>(parsed)) {
        if (!parsed.success) {
          const message = extractErrorMessage(parsed, response.status);
          const validationErrors = extractValidationErrors(parsed);
          const apiErr = new ApiError(message, response.status, validationErrors, parsed, false);
          logRealApiError({ method, url, error: apiErr, rawResponse: parsed, requestBody: fetchOptions.body });
          throw apiErr;
        }
        return parsed;
      }

      // Fallback envelope wrapper if an endpoint returns bare JSON on 2xx
      return {
        success: true,
        message: '',
        data: parsed as T | null,
        errors: null,
        meta: null,
      };
    } catch (err: unknown) {
      clearTimeout(timeoutId);

      if (err instanceof ApiError) {
        throw err;
      }

      if (err instanceof Error && err.name === 'AbortError') {
        const timeoutErr = new ApiError('Request timed out', 408, null, null, true);
        logRealApiError({
          method,
          url,
          error: timeoutErr,
          rawResponse: null,
          requestBody: fetchOptions.body,
          originalError: err,
        });
        throw timeoutErr;
      }

      const rawNetworkMsg =
        err instanceof Error && err.message ? err.message : 'Unable to connect to server';

      const netErr = new ApiError(rawNetworkMsg, 0, null, null, true);
      logRealApiError({
        method,
        url,
        error: netErr,
        rawResponse: null,
        requestBody: fetchOptions.body,
        originalError: err,
      });
      throw netErr;
    }
  }

  /**
   * Dispatches a request and returns the unwrapped `envelope.data` of type T.
   */
  public async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const envelope = await this.requestEnvelope<T>(endpoint, options);
    return envelope.data as T;
  }

  public get<T>(
    endpoint: string,
    params?: Record<string, QueryParamValue>,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET', params });
  }

  public getEnvelope<T>(
    endpoint: string,
    params?: Record<string, QueryParamValue>,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    return this.requestEnvelope<T>(endpoint, { ...options, method: 'GET', params });
  }

  public post<T>(endpoint: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  public postEnvelope<T>(
    endpoint: string,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.requestEnvelope<T>(endpoint, {
      ...options,
      method: 'POST',
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  public put<T>(endpoint: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  public putEnvelope<T>(
    endpoint: string,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.requestEnvelope<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  public patch<T>(endpoint: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  public patchEnvelope<T>(
    endpoint: string,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.requestEnvelope<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  public delete<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }

  public deleteEnvelope<T>(endpoint: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.requestEnvelope<T>(endpoint, { ...options, method: 'DELETE' });
  }

  public upload<T>(endpoint: string, formData: FormData, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'POST', body: formData });
  }
}

/** Single shared API client singleton */
export const apiClient = new ApiClient(config.apiBaseUrl);
export type { RequestOptions, ApiResponse };
