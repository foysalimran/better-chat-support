/**
 * Append a query string to a REST base URL with the correct separator.
 *
 * `restUrl` is `rest_url('better-chat-support/v1')`, whose shape depends on the site's
 * permalink setting:
 *   - Pretty permalinks → `https://site/wp-json/better-chat-support/v1`  (no `?`)
 *   - Plain permalinks  → `https://site/index.php?rest_route=/better-chat-support/v1`
 *     (already contains a `?`)
 *
 * Appending `/path?query` by hand works for the pretty form but corrupts the
 * plain form — the second `?` folds `query` into the `rest_route` value, so the
 * route no longer matches and the request 404s (symptom: the dashboard showing
 * all zeros on plain permalinks). Appending a path segment is
 * always safe; only the query string needs the separator picked correctly.
 *
 * @param {string} url The URL so far (base + any path), may already contain `?`.
 * @param {string|URLSearchParams|Record<string,string>} [params] Query params.
 * @returns {string}
 */
export function withQuery(url, params) {
  if (params == null) return url;
  let qs =
    typeof params === "string" ? params : new URLSearchParams(params).toString();
  qs = qs.replace(/^[?&]/, "");
  if (!qs) return url;
  return url + (url.includes("?") ? "&" : "?") + qs;
}
