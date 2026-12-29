import { withQuery } from "./restUrl";

const { chatRestUrl = "", proRestUrl = "", nonce = "" } = window.mcsAdmin || {};

/** Call better-chat-support/v2 as the logged-in user (cookie + REST nonce). */
export function chatApi(path, options) {
  return restCall(chatRestUrl, path, options);
}

/** Call the Pro add-on's better-chat-support-pro/v1 endpoints. */
export function proApi(path, options) {
  return restCall(proRestUrl, path, options);
}

async function restCall(base, path, { method = "GET", query, body } = {}) {
  const res = await fetch(withQuery(base + path, query), {
    method,
    credentials: "same-origin",
    headers: { "X-WP-Nonce": nonce, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }
  return data;
}

/** Send a file (multipart) to a chat route. @since 3.1.0 */
export async function chatUpload(path, fields) {
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => v !== undefined && v !== null && form.append(k, v));
  const res = await fetch(chatRestUrl + path, { method: "POST", credentials: "same-origin", headers: { "X-WP-Nonce": nonce, Accept: "application/json" }, body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
}

/** A chat file (URL from the API) as a local object URL. @since 3.1.0 */
export async function chatFileUrl(url) {
  const res = await fetch(url, { credentials: "same-origin", headers: { "X-WP-Nonce": nonce } });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return URL.createObjectURL(await res.blob());
}

/** "Y-m-d H:i:s" UTC cursor from an ISO string. */
export function toCursor(iso) {
  return iso ? iso.replace("T", " ").replace(/Z$/, "").slice(0, 19) : "";
}

/** Short relative time: "now", "5m", "3h", "Mon", "12 Nov". */
export function shortTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 6 * 86400) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function clockTime(iso) {
  return iso ? new Date(iso).toLocaleString(undefined, { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" }) : "";
}
