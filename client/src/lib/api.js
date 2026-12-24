const BASE_URL = import.meta.env.REACT_APP_API_URL || 'http://localhost:3000/api';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Uses the session cookie, or a bearer token when one is given so the console
// can run several users in one tab.
export function createApi(token) {
  async function request(method, path, { json, body } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (json) headers['Content-Type'] = 'application/json';

    let response;
    try {
      response = await fetch(BASE_URL + path, {
        method,
        headers,
        body: json ? JSON.stringify(json) : body,
        credentials: token === undefined ? 'include' : 'omit',
      });
    } catch {
      throw new ApiError(0, "Can't reach the server. Check that it's running and try again.");
    }
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ApiError(response.status, error.message || `Request failed (${response.status})`);
    }
    return response;
  }

  const read = async (...args) => (await request(...args)).json();
  return {
    get: path => read('GET', path),
    post: (path, json) => read('POST', path, { json }),
    put: (path, json) => read('PUT', path, { json }),
    upload(path, blob) {
      const body = new FormData();
      body.append('file', blob, 'blob');
      return read('POST', path, { body });
    },
    async download(path) {
      return new Uint8Array(await (await request('GET', path)).arrayBuffer());
    },
  };
}

export const api = createApi();
