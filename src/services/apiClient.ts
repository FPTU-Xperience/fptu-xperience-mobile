// services/apiClient.ts
//
// HTTP client cho FPTU ClubHub API Gateway (EXPO_PUBLIC_API_URL).
//
// - Mọi request xác thực sử dụng token của phiên hiện tại.
// - Lỗi chuẩn hóa thành ApiError { status, code, errors } + thông điệp tiếng Việt.
// - Auto-refresh: nhận 401 → gọi refreshHandler (services/auth.ts) để lấy access
//   token mới rồi thử lại request 1 lần. Handler do AuthProvider đăng ký.

const BASE_URL: string =
  (process.env.EXPO_PUBLIC_API_URL ?? 'https://clubreporthub.duckdns.org').replace(/\/+$/, '');

/** Token runtime — đặt khi login Google thành công (auth.ts gọi setRuntimeToken). */
let runtimeToken: string | null = null;
let sessionGeneration = 0;

export function beginSessionChange(): number {
  runtimeToken = null;
  return ++sessionGeneration;
}

export function currentSessionGeneration(): number {
  return sessionGeneration;
}

/** Đăng nhập (auth.ts) gọi hàm này để gắn token thật; logout gọi `setRuntimeToken(null)`. */
export function setRuntimeToken(token: string | null): void {
  runtimeToken = token;
}

export function getAccessToken(): string | null {
  return runtimeToken;
}

export class ApiError extends Error {
  /** Mã lỗi ổn định của API (vd "REGISTRATION_CLOSED"), null nếu response không có. */
  readonly code: string | null;
  readonly status: number;
  /** Field-level validation errors (nếu có). */
  readonly errors: Record<string, string[]> | null;

  constructor(message: string, status: number, code: string | null, errors: Record<string, string[]> | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiFetchOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Gắn Bearer token — mặc định true. */
  auth?: boolean;
  /** Timeout ms — mặc định 20000. */
  timeoutMs?: number;
  /** Header bổ sung (vd Idempotency-Key). */
  headers?: Record<string, string>;
  /**
   * Bỏ qua cơ chế refresh-token khi gặp 401 — dùng cho chính endpoint
   * `/api/auth/refresh` để tránh vòng lặp refresh vô hạn.
   */
  skipAuthRefresh?: boolean;
  binary?: boolean;
}

export interface BinaryResponse {
  bytes: ArrayBuffer;
  mimeType: string;
}

// ---------------------------------------------------------------------------
// Refresh token — access token sống 30 phút, refresh token sống 7 ngày.
// Backend ROTATE refresh token (token cũ bị revoke, token mới trả về) và
// coi là "token reuse" nếu refresh lại bằng token đã bị revoke → **revoke cả
// family** ⇒ buộc user đăng nhập lại. Vì vậy phải serialize: chỉ 1 refresh
// chạy tại 1 thời điểm, các request khác chờ chung kết quả đó.
// ---------------------------------------------------------------------------

/** Làm mới access token. Trả token mới, hoặc null nếu không refresh được. */
export type RefreshHandler = () => Promise<string | null>;

/** Gọi khi refresh thất bại → phiên hết hạn thật sự. */
export type AuthFailureHandler = () => void;

let refreshHandler: RefreshHandler | null = null;
let authFailureHandler: AuthFailureHandler | null = null;

/**
 * services/auth.ts đăng ký handler ở đây (tránh phụ thuộc vòng:
 * apiClient không import auth, auth import apiClient).
 */
export function setRefreshHandler(handler: RefreshHandler | null): void {
  refreshHandler = handler;
}

/** AuthProvider đăng ký để chuyển user về màn login khi phiên hết hạn. */
export function setAuthFailureHandler(handler: AuthFailureHandler | null): void {
  authFailureHandler = handler;
}

export interface ApiResponse<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

const NETWORK_MESSAGE = 'Không thể kết nối tới máy chủ. Kiểm tra kết nối mạng rồi thử lại.';
const TIMEOUT_MESSAGE = 'Máy chủ phản hồi quá lâu. Hãy thử lại.';
const NETWORK_ERROR = /failed to fetch|fetch failed|network request failed|network\s*error|load failed|internet connection.*offline|err_(?:internet_disconnected|network_changed|connection_(?:refused|reset))/i;
const UNEXPECTED_ERROR = 'Đã có lỗi xảy ra. Hãy thử lại.';

function errorText(error: unknown): string {
  if (typeof error === 'string') return error.trim();
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string')
    return error.message.trim();
  return '';
}

async function doFetch(
  path: string,
  opts: ApiFetchOptions,
  token: string | null,
): Promise<ApiResponse<unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20_000);
  try {
    const multipart = opts.body instanceof FormData;
    const headers: Record<string, string> = {
      ...(multipart ? {} : { 'Content-Type': 'application/json' }),
      ...(opts.auth === false ? {} : { Authorization: `Bearer ${token}` }),
      ...opts.headers,
    };
    const res = await fetch(`${BASE_URL}${path}`, {
      method: opts.method ?? 'GET',
      signal: controller.signal,
      headers,
      redirect: opts.binary ? 'error' : undefined,
      body: multipart ? opts.body as FormData : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });

    if (res.ok && opts.binary) {
      const limit = 100 * 1024 * 1024;
      if (Number(res.headers.get('content-length')) > limit) throw new Error('Tệp vượt quá giới hạn 100 MB.');
      const bytes = await res.arrayBuffer();
      if (bytes.byteLength > limit) throw new Error('Tệp vượt quá giới hạn 100 MB.');
      return { ok: true, status: res.status, data: { bytes, mimeType: res.headers.get('content-type')?.split(';')[0] || '' } };
    }

    let data: unknown = null;
    if (res.status !== 204) {
      const text = await res.text();
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text; // response không phải JSON (nhiều endpoint trả string/plain)
        }
      }
      // 2xx nhưng body rỗng
      if (res.ok && data === null && text === '') data = null;
    }
    if (res.ok) return { ok: true, status: res.status, data };

    // Parse error body: { message, code?, errors? } hoặc RFC7807 { title, status }
    let code: string | null = null;
    let errors: Record<string, string[]> | null = null;
    let serverMessage: string | null = null;
    if (typeof data === 'object' && data !== null) {
      const body = data as Record<string, unknown>;
      code = typeof body.code === 'string' ? body.code : null;
      if (body.errors && typeof body.errors === 'object') {
        const parsed: Record<string, string[]> = {};
        for (const [k, v] of Object.entries(body.errors as Record<string, unknown>)) {
          parsed[k] = Array.isArray(v) ? (v as unknown[]).map(String) : [String(v)];
        }
        errors = parsed;
      }
      serverMessage =
        typeof body.message === 'string' ? body.message : typeof body.title === 'string' ? body.title : null;
    }
    return { ok: false, status: res.status, data: { message: serverMessage, code, errors, status: res.status } };
  } catch (error) {
    if (controller.signal.aborted) throw new ApiError(TIMEOUT_MESSAGE, 0, 'REQUEST_TIMEOUT', null);
    if (NETWORK_ERROR.test(errorText(error))) throw new ApiError(NETWORK_MESSAGE, 0, 'NETWORK_ERROR', null);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Gọi API, parse response. Lỗi → throw ApiError (message đã map sang tiếng Việt
 * qua API_ERROR_MESSAGES nếu có code; không có code thì dùng message server hoặc HTTP status).
 */
export async function apiFetch<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  const needsAuth = opts.auth !== false;
  const generation = sessionGeneration;
  const checkSession = () => {
    if (needsAuth && generation !== sessionGeneration) {
      throw new ApiError('Phiên đăng nhập đã thay đổi.', 401, 'SESSION_CHANGED', null);
    }
  };
  let token = needsAuth ? getAccessToken() : null;
  if (needsAuth && !token) {
    throw new ApiError('Vui lòng đăng nhập để tiếp tục.', 401, 'UNAUTHORIZED', null);
  }
  // Access token sống 30 phút → hết hạn nhận 401. Refresh token sống 7 ngày,
  // BE ROTATE (token cũ bị revoke; refresh lại token cũ = "reuse" → revoke cả
  // family) ⇒ refreshHandler phải serialize, chỉ chạy 1 lần, trả kết quả cho
  // mọi request.
  let result = await doFetch(path, opts, token);
  checkSession();
  let refreshed = false;
  let expired = false;

  if (!result.ok && result.status === 401 && needsAuth && !opts.skipAuthRefresh && refreshHandler) {
    const currentToken = getAccessToken();
    const newToken = currentToken && currentToken !== token ? currentToken : await refreshHandler();
    checkSession();
    if (newToken) {
      refreshed = true;
      token = newToken;
      result = await doFetch(path, opts, token);
      checkSession();
    } else {
      expired = true;
    }
  }

  if (!result.ok) {
    const errBody = result.data as {
      message?: string | null;
      code?: string | null;
      errors?: Record<string, string[]> | null;
      status?: number;
    };
    const status = result.status;
    const code = errBody?.code ?? null;
    // 401 mà KHÔNG refresh được (thiếu refresh token / refresh bị từ chối) →
    // phiên hết hạn thật → đưa user về màn login.
    // 401 sau khi refresh thành công vẫn lỗi → service downstream từ chối token;
    // không được logout vì có thể chỉ là quyền riêng của endpoint đó.
    if (status === 401 && expired && !refreshed) authFailureHandler?.();
    throw new ApiError(
      describeApiError(status, code, errBody?.message ?? null, errBody?.errors ?? null),
      status,
      code,
      errBody?.errors ?? null,
    );
  }
  return result.data as T;
}

/** URL join: không trùng /api. */
export function apiPath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

/** Build query string từ object (bỏ null/undefined/'' ). */
export function toQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') continue;
    qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

// ---------------------------------------------------------------------------
// Error mapping (code → tiếng Việt). Dùng bảng này trong UI (thông báo toast/Alert).
// ---------------------------------------------------------------------------

const API_ERROR_MESSAGES: Record<string, string> = {
  NETWORK_ERROR: NETWORK_MESSAGE,
  REQUEST_TIMEOUT: TIMEOUT_MESSAGE,
  // Auth / session
  // BE trả code lowercase cho endpoint đăng nhập
  // (src/Services/AuthService/Endpoints/EmailLoginEndpoints.cs → "invalid_credentials").
  // Tra cứu bảng này KHÔNG phân biệt hoa thường → key viết hoa vẫn khớp.
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng, hoặc tài khoản không được phép đăng nhập.',
  UNAUTHORIZED: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  NOT_FOUND: 'Không tìm thấy dữ liệu.',
  // Activities / registration
  REGISTRATION_CLOSED: 'Đăng ký đã đóng cho hoạt động này.',
  STALE_REGISTRATION: 'Đăng ký hoặc điều kiện hủy đã thay đổi. Vui lòng tải lại hoạt động rồi thử lại.',
  CANCELLATION_CLOSED: 'Không thể hủy đăng ký: hoạt động đã bắt đầu hoặc đã có lượt điểm danh.',
  INVALID_CANCELLATION: 'Yêu cầu hủy không hợp lệ. Vui lòng tải lại hoạt động rồi thử lại.',
  ACTIVITY_FULL: 'Hoạt động đã đầy đủ chỗ.',
  SELF_REGISTRATION_ONLY: 'Bạn chỉ có thể đăng ký cho chính mình.',
  REGISTRATION_REQUIRED: 'Bạn cần đăng ký trước khi điểm danh.',
  // Check-in / attendance
  ATTENDANCE_CLOSED: 'Phiên điểm danh đã đóng.',
  INVALID_ATTENDANCE_CHALLENGE: 'Mã không hợp lệ hoặc đã hết hạn. Với mã cá nhân, hãy tạo mã mới bằng cùng tài khoản trên web.',
  ATTENDANCE_CODE_USED: 'Phiên này đã có kết quả điểm danh. Hãy tải lại tab Điểm danh.',
  LOCATION_OUTSIDE_POLICY: 'Chưa xác nhận được bạn ở trong bán kính điểm danh. Hãy bật vị trí chính xác và thử lại tại địa điểm của phiên.',
  ATTENDANCE_REVOKED: 'Lượt điểm danh này đã bị thu hồi và không thể khôi phục.',
  QR_REQUIRED: 'Thiếu mã điểm danh (sessionId + challenge).',
  ATTENDANCE_UNCONFIGURED: 'Hệ thống điểm danh chưa được cấu hình. Vui lòng thử lại sau.',
  MEMBERSHIP_SERVICE_UNAVAILABLE: 'Không thể xác minh thành viên. Vui lòng thử lại sau.',
  // Clubs
  CLUB_CLOSED: 'CLB hiện không đang tuyển thành viên.',
  INVALID_DISCOVERY_QUERY: 'Yêu cầu tìm kiếm không hợp lệ. Vui lòng thử lại.',
  INVALID_ACTIVITY_STATUS: 'Trạng thái hoạt động không hợp lệ.',
  DISCOVERY_AUTHORITY_UNAVAILABLE: 'Quyền xem hoạt động tạm thời không khả dụng. Vui lòng thử lại sau.',
  // Experience / radar
  SCORE_POLICY_UNAPPROVED: 'Chính sách điểm chưa được phê duyệt. Đang hiển thị dữ liệu dự phòng.',
  SCORE_POLICY_UNSUPPORTED: 'Chính sách điểm chưa hỗ trợ. Vui lòng thử lại sau.',
  SEMESTER_REQUIRED: 'Vui lòng chọn học kỳ trước.',
  RECOMMENDATION_SOURCE_UNAVAILABLE: 'Nguồn đề xuất không khả dụng. Đang hiển thị danh sách hoạt động thường.',
  RECOMMENDATION_SOURCE_CHANGED: 'Dữ liệu đề xuất đã thay đổi. Vui lòng tải lại.',
  // Profile / schedule
  STALE_PROFILE: 'Hồ sơ đã thay đổi. Vui lòng tải lại rồi thử lần nữa.',
  CALENDAR_CHANGED: 'Lịch học đã thay đổi. Vui lòng tải lại.',
  SEMESTER_UNCONFIGURED: 'Học kỳ này chưa được cấu hình lịch.',
  SEMESTER_ALIAS_AMBIGUOUS: 'Học kỳ không rõ ràng. Vui lòng kiểm tra lại.',
  SEMESTER_READ_ONLY: 'Học kỳ đã khóa. Không thể chỉnh sửa.',
  RESOURCE_ACCESS_DENIED: 'Bạn không có quyền xem tài nguyên này.',
  RESOURCE_LIMIT_REACHED: 'Hoạt động đã đạt giới hạn tài nguyên đính kèm.',
  ACTIVITY_CANCELLED: 'Hoạt động đã bị hủy — dữ liệu chỉ đọc.',
  ACTIVITY_NOT_FOUND: 'Không tìm thấy hoạt động.',
  INVALID_SELF_PROFILE: 'Dữ liệu hồ sơ không hợp lệ.',
  ACCOUNT_INELIGIBLE: 'Tài khoản không hợp lệ để thực hiện thao tác này.',
  // Common
  VALIDATION_ERROR: 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
  VERSION_CONFLICT: 'Dữ liệu đã thay đổi. Vui lòng tải lại và thử lại.',
  DUPLICATE: 'Thao tác đã được thực hiện trước đó.',
  RATE_LIMITED: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau.',
  SERVICE_UNAVAILABLE: 'Hệ thống tạm thời không khả dụng. Vui lòng thử lại sau.',
};

const HTTP_STATUS_MESSAGES: Record<number, string> = {
  400: 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại.',
  401: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy dữ liệu.',
  409: 'Trạng thái dữ liệu xung đột. Vui lòng tải lại và thử lại.',
  422: 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
  429: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau.',
  500: 'Có lỗi ở máy chủ. Vui lòng thử lại sau.',
  503: 'Hệ thống tạm thời không khả dụng. Vui lòng thử lại sau.',
  504: TIMEOUT_MESSAGE,
};

/**
 * Ưu tiên mã nghiệp vụ, sau đó là thông báo an toàn cho trạng thái HTTP.
 *
 * Tra cứu `code` KHÔNG phân biệt hoa thường: BE dùng lẫn lộn convention
 * (`invalid_credentials` lowercase ở endpoint login, `INVALID_BODY` /
 * `SCHEDULE_CHANGED` uppercase ở service khác) — bảng ở trên viết hoa.
 */
export function describeApiError(
  status: number,
  code: string | null,
  serverMessage: string | null,
  _errors: Record<string, string[]> | null,
): string {
  if (code) {
    const message = API_ERROR_MESSAGES[code.toUpperCase()];
    if (message) return message;
  }
  if (status >= 500) return HTTP_STATUS_MESSAGES[status] ?? HTTP_STATUS_MESSAGES[503];
  if (serverMessage) return getApiErrorMessage(serverMessage);
  return HTTP_STATUS_MESSAGES[status] ?? UNEXPECTED_ERROR;
}

/** Dùng trong catch của component: trả thông điệp tiếng Việt cho mọi lỗi. */
export function getApiErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err && (err.name === 'AbortError' || err.name === 'TimeoutError'))
    return TIMEOUT_MESSAGE;
  const message = errorText(err);
  if (NETWORK_ERROR.test(message)) return NETWORK_MESSAGE;
  if (/^(?:TypeError: |SyntaxError: )?(?:cannot read propert(?:y|ies)|unexpected token|JSON parse error)/i.test(message))
    return UNEXPECTED_ERROR;
  return message || UNEXPECTED_ERROR;
}

/** HTTP status + code có phải lỗi "không tìm thấy" (để UI hiện EmptyState thay vì ErrorState). */
export function isNotFoundError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.code === 'NOT_FOUND');
}
