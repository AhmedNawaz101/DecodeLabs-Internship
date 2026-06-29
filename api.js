/* =========================================
   HTTP SERVICE MODULE
   Centralized fetch wrapper with error handling
   ========================================= */

const API_CONFIG = {
    DEFAULT_BASE_URL: 'http://127.0.0.1:8000',
    REQUEST_TIMEOUT_MS: 10000,
};

/**
 * Resolve API base URL from runtime context.
 * Same-origin when FastAPI serves the frontend; fallback when using Live Server.
 */
function resolveApiBaseUrl() {
    const { origin, protocol, port } = window.location;

    if (protocol === 'file:' || !origin || origin === 'null') {
        return API_CONFIG.DEFAULT_BASE_URL;
    }

    if (port === '8000') {
        return origin;
    }

    return API_CONFIG.DEFAULT_BASE_URL;
}

const API_BASE_URL = resolveApiBaseUrl();

/**
 * Typed error for API and network failures.
 * status === 0 indicates the request never reached the server.
 */
class ApiError extends Error {
    constructor(message, { status = 0, statusText = '', detail = null } = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.statusText = statusText;
        this.detail = detail;
    }

    get isNetworkError() {
        return this.status === 0;
    }

    get isClientError() {
        return this.status >= 400 && this.status < 500;
    }

    get isServerError() {
        return this.status >= 500;
    }

    get isTimeout() {
        return this.detail === 'timeout';
    }
}

/**
 * Extract a human-readable message from a failed response body.
 * Handles FastAPI's `detail` field (string or validation array).
 */
async function parseErrorBody(response) {
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
        try {
            const body = await response.json();

            if (Array.isArray(body.detail)) {
                return body.detail.map((entry) => entry.msg || entry.message).join(', ');
            }

            return body.message || body.detail || body.error || response.statusText;
        } catch {
            return response.statusText;
        }
    }

    try {
        const text = await response.text();
        return text || response.statusText;
    } catch {
        return response.statusText;
    }
}

/**
 * Core fetch wrapper. Throws ApiError when response.ok is false.
 *
 * @param {string} endpoint - Path appended to API_BASE_URL (e.g. '/tasks')
 * @param {object} options
 * @param {string} [options.method='GET']
 * @param {object} [options.body] - Serialized as JSON when provided
 * @param {object} [options.headers] - Extra request headers
 * @param {boolean} [options.parseJson=true] - Parse JSON response; set false for 204
 * @param {number} [options.timeoutMs] - Abort request after this many milliseconds
 * @returns {Promise<any|null>}
 */
async function request(endpoint, {
    method = 'GET',
    body,
    headers = {},
    parseJson = true,
    timeoutMs = API_CONFIG.REQUEST_TIMEOUT_MS,
} = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const config = {
        method,
        headers: { ...headers },
        signal: controller.signal,
    };

    if (body !== undefined) {
        config.headers['Content-Type'] = 'application/json';
        config.body = JSON.stringify(body);
    }

    let response;

    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new ApiError('Request timed out. Please try again.', {
                status: 0,
                statusText: 'Timeout',
                detail: 'timeout',
            });
        }

        throw new ApiError('Unable to reach the server. Is the API running?', {
            status: 0,
            statusText: 'Network Error',
            detail: error.message,
        });
    } finally {
        clearTimeout(timeoutId);
    }

    if (!response.ok) {
        const detail = await parseErrorBody(response);
        const fallback = `Request failed (${response.status} ${response.statusText})`;

        throw new ApiError(detail || fallback, {
            status: response.status,
            statusText: response.statusText,
            detail,
        });
    }

    if (response.status === 204 || !parseJson) {
        return null;
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
        return null;
    }

    return response.json();
}

/** Domain-specific API built on the shared request wrapper */
const TaskAPI = {
    getTasks: () => request('/tasks'),

    createTask: (title) =>
        request('/tasks', {
            method: 'POST',
            body: { title, completed: false },
        }),

    updateTask: (id, completed) =>
        request(`/tasks/${id}`, {
            method: 'PUT',
            body: { completed },
        }),

    deleteTask: (id) =>
        request(`/tasks/${id}`, {
            method: 'DELETE',
            parseJson: false,
        }),
};
