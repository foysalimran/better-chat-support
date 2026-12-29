/**
 * Timezone select options from GET /settings/timezones ([{id, code}] or
 * plain ids). The country name is added to each label, so searching
 * "bangladesh" or "germany" finds the right entry even though the
 * identifiers use city names.
 */
export function timezoneOptions(timezones = []) {
  let dn = null;
  try {
    if (typeof Intl !== "undefined" && Intl.DisplayNames) {
      dn = new Intl.DisplayNames(["en"], { type: "region" });
    }
  } catch { /* Intl not available */ }

  return timezones.map((tz) => {
    // Support both old string format ("Asia/Dhaka") and new object format ({id, code})
    const id   = typeof tz === "string" ? tz : (tz?.id  ?? "");
    const code = typeof tz === "object" ? (tz?.code ?? "") : "";

    let country = "";
    if (dn && code && /^[A-Z]{2}$/.test(code)) {
      try { country = dn.of(code) ?? ""; } catch { /* ignore */ }
    }

    const display = id.replace(/_/g, " ");
    const label   = country ? `${display} (${country})` : display;

    return [id, label];
  });
}
