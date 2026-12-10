export type ThemePreference = "light" | "dark" | "system";

/** MailSh opens in the dark theme; "system" is a choice a visitor saves, no longer the default. */
export const DEFAULT_THEME: ThemePreference = "dark";

export const THEME_STORAGE_KEY = "mailflare-theme";
export const THEME_CHANGED_EVENT = "mailflare:theme-changed";

// Runs in <head> before paint, so the first frame already has the right theme (same approach as the
// sidebar width). Keep it in sync with resolveTheme/applyTheme below.
export const themeBootstrapScript = `(() => {
	let preference = "${DEFAULT_THEME}";
	try {
		const saved = localStorage.getItem("${THEME_STORAGE_KEY}");
		if (saved === "light" || saved === "dark" || saved === "system") preference = saved;
	} catch {}
	try {
		const dark = preference === "dark" || (preference === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
		document.documentElement.classList.toggle("dark", dark);
		document.documentElement.classList.toggle("light", !dark);
		// The static theme-color metas follow the OS; make the browser chrome follow the theme from the first frame.
		for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute("content", dark ? "#202124" : "#f6f8fc");
	} catch {}
})();`;

export function isThemePreference(value: unknown): value is ThemePreference {
	return value === "light" || value === "dark" || value === "system";
}

export function readThemePreference(): ThemePreference {
	if (typeof window === "undefined") return DEFAULT_THEME;
	try {
		const saved = localStorage.getItem(THEME_STORAGE_KEY);
		return isThemePreference(saved) ? saved : DEFAULT_THEME;
	} catch {
		return DEFAULT_THEME;
	}
}

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
	if (preference !== "system") return preference;
	if (typeof window === "undefined") return "light";
	return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// The --background tokens in globals.css. The static theme-color metas follow the OS, so the toolbar
// follows the page here once the theme is known.
const THEME_COLORS = { light: "#f6f8fc", dark: "#202124" };

export function applyTheme(preference: ThemePreference): void {
	if (typeof document === "undefined") return;
	const dark = resolveTheme(preference) === "dark";
	document.documentElement.classList.toggle("dark", dark);
	document.documentElement.classList.toggle("light", !dark);
	for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
		meta.setAttribute("content", dark ? THEME_COLORS.dark : THEME_COLORS.light);
	}
}

export function saveThemePreference(preference: ThemePreference): void {
	try {
		// "system" is saved too: without a saved choice the default is dark, not the OS setting.
		localStorage.setItem(THEME_STORAGE_KEY, preference);
	} catch {
		// Storage can be unavailable in private windows; the theme still applies for this page.
	}
	applyTheme(preference);
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: preference }));
}
