/** True when the Pro add-on is active (set by PHP in window.mcsAdmin). */
export const IS_PRO = !!(typeof window !== "undefined" && window.mcsAdmin && window.mcsAdmin.isPro);
