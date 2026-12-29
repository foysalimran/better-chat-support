// Inline SVG icons (replace icofont in the new widget). Static strings only.
const svg = (d, extra = "") =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${extra}>${d}</svg>`;

export const CHAT_ICON = svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z"/>');
export const CLOSE_ICON = svg('<path d="M6 6l12 12M18 6L6 18"/>');
export const CLIP_ICON = svg('<path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>');
export const FILE_ICON = svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>');
export const SEND_ICON = svg('<path d="M4 12l16-8-6 16-2.5-6.5L4 12z"/>');
export const MESSENGER_ICON = svg('<path d="M12 3C7 3 3 6.7 3 11.3c0 2.6 1.3 4.9 3.3 6.4V21l3-1.7c.9.3 1.8.4 2.7.4 5 0 9-3.7 9-8.3S17 3 12 3z"/><path d="M7.5 13.5l3-3 2.5 2 3.5-3"/>');
export const WHATSAPP_ICON = svg('<path d="M20.5 11.6A8.5 8.5 0 0 1 8 19.1L3.5 20.5 5 16.2a8.5 8.5 0 1 1 15.5-4.6z"/><path d="M9 8.5c0 3.6 2.9 6.5 6.5 6.5l1-1.5-2-1-1 1a4 4 0 0 1-3-3l1-1-1-2-1.5 1z"/>');
export const TELEGRAM_ICON = svg('<path d="M21 4L3 11l6 2 2 6 3-4 5 4 2-15z"/><path d="M9 13l8-6"/>');
export const LINK_ICON = svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>');

export const CHANNEL_ICONS = { messenger: MESSENGER_ICON, whatsapp: WHATSAPP_ICON, telegram: TELEGRAM_ICON };
