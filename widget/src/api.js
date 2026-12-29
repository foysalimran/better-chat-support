// Thin client for better-chat-support/v2/chat/*.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code || "Request failed");
    this.status = status;
    this.code = code;
  }
}

/**
 * Join the REST base and a "path?query". With plain permalinks the base is
 * "…/index.php?rest_route=/better-chat-support/v2/chat/", which already has
 * a "?", so the query must be joined with "&".
 */
export function joinUrl(base, path) {
  const i = path.indexOf("?");
  const route = i < 0 ? path : path.slice(0, i);
  const query = i < 0 ? "" : path.slice(i + 1);
  const url = base + route;
  return query ? url + (url.indexOf("?") < 0 ? "?" : "&") + query : url;
}

/** Send a file (multipart) with an optional caption. @since 3.1.0 */
export function upload(cfg, path, { token, file, message }) {
  const form = new FormData();
  form.append("file", file, file.name);
  if (message) form.append("message", message);
  return fetch(joinUrl(cfg.restUrl, path), {
    method: "POST",
    headers: { Accept: "application/json", "X-BCS-Token": token },
    body: form,
    credentials: "omit",
    cache: "no-store",
  }).then((res) =>
    res.json().catch(() => ({})).then((data) => {
      if (!res.ok) throw new ApiError(res.status, data && data.code, data && data.message);
      return data;
    })
  );
}

/** Fetch a file the token may read, as a local object URL. @since 3.1.0 */
export function fileUrl(cfg, path, token) {
  return fetch(joinUrl(cfg.restUrl, path), { headers: { "X-BCS-Token": token }, credentials: "omit" })
    .then((res) => { if (!res.ok) throw new ApiError(res.status); return res.blob(); })
    .then((blob) => URL.createObjectURL(blob));
}

export function api(cfg, path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers["X-BCS-Token"] = token;
  return fetch(joinUrl(cfg.restUrl, path), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "omit", // Token auth; cookies would only add a nonce check.
    cache: "no-store",
  }).then((res) =>
    res.json().catch(() => ({})).then((data) => {
      if (!res.ok) throw new ApiError(res.status, data && data.code, data && data.message);
      return data;
    })
  );
}
