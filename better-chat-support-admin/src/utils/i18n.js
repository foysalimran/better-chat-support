const s = window.mcsAdmin?.strings ?? {};

// Decode HTML entities that esc_html__() introduces before JSON encoding
// (e.g. "Header &amp; Footer" → "Header & Footer").
const _dec = (() => {
  try {
    const el = document.createElement("textarea");
    return (v) => { el.innerHTML = v; return el.value; };
  } catch { return (v) => v; }
})();

export const __ = (str) => _dec(s[str] ?? str);
