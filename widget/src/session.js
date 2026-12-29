// The visitor's conversation, kept in localStorage. Storage can be blocked
// (private mode, cookie settings), so every access is guarded and the chat
// still works for the current page view.
const KEY = "bcs_chat_v1";
let memory = null;

export function loadSession() {
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) || "null");
    if (s && typeof s.id === "string" && /^[a-f0-9]{64}$/.test(s.token || "")) return s;
  } catch (e) {}
  return memory;
}

export function saveSession(s) {
  memory = s;
  try {
    if (s) window.localStorage.setItem(KEY, JSON.stringify(s));
    else window.localStorage.removeItem(KEY);
  } catch (e) {}
}

export function updateSession(patch) {
  const s = loadSession();
  if (s) saveSession(Object.assign({}, s, patch));
}

export function flag(name, value) {
  try {
    if (value === undefined) return window.localStorage.getItem("bcs_" + name) === "1";
    window.localStorage.setItem("bcs_" + name, value ? "1" : "0");
  } catch (e) {}
  return false;
}
