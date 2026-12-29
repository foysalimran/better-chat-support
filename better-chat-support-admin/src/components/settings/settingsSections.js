import { Wrench } from "lucide-react";

/**
 * The Settings screen's sections. (License is a Pro-only section and is not
 * part of the Free version.)
 */
export const SETTINGS_SECTIONS = [
  { id: "advanced", label: "Advance", icon: Wrench },
];

/** localStorage key remembering the last-viewed Settings section. */
export const SETTINGS_SECTION_STORAGE_KEY = "mcs-settings-section";

/** localStorage key for the Settings rail's collapsed state. */
export const SETTINGS_SIDEBAR_STORAGE_KEY = "mcs-settings-sidebar";
