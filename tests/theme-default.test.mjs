import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = mkdtempSync(join(tmpdir(), "mailflare-theme-default-"));
after(() => rmSync(outDir, { recursive: true, force: true }));

let themeUtils;
async function loadThemeUtils() {
	if (!themeUtils) {
		const outfile = join(outDir, "theme-utils.mjs");
		await build({
			entryPoints: [join(root, "src/components/theme-utils.ts")],
			bundle: true,
			format: "esm",
			platform: "node",
			outfile,
			logLevel: "silent",
		});
		themeUtils = await import(outfile);
	}
	return themeUtils;
}

// The script runs in <head> before hydration, so the page is a small fake of the little it touches.
function bootstrap({ saved = null, systemDark = false, storageBroken = false } = {}) {
	const classes = new Set();
	const metas = ["#f6f8fc", "#202124"].map((content) => ({
		content,
		setAttribute(name, value) {
			if (name === "content") this.content = value;
		},
	}));
	const document = {
		documentElement: { classList: { toggle(name, on) { if (on) classes.add(name); else classes.delete(name); } } },
		querySelectorAll: (selector) => (selector === 'meta[name="theme-color"]' ? metas : []),
	};
	const localStorage = {
		getItem(key) {
			assert.equal(key, "mailflare-theme");
			if (storageBroken) throw new Error("Storage is disabled");
			return saved;
		},
	};
	const matchMedia = () => ({ matches: systemDark });
	runInNewContext(themeUtils.themeBootstrapScript, { document, localStorage, matchMedia });
	return { classes: [...classes].sort(), themeColor: metas.map((meta) => meta.content) };
}

test("the app opens in the dark theme", async () => {
	assert.equal((await loadThemeUtils()).DEFAULT_THEME, "dark");
});

test("without a saved preference the first frame is dark, whatever the system looks like", async () => {
	await loadThemeUtils();
	for (const systemDark of [false, true]) {
		assert.deepEqual(bootstrap({ systemDark }), { classes: ["dark"], themeColor: ["#202124", "#202124"] });
	}
});

test("a saved light or dark preference wins over the default and over the system", async () => {
	await loadThemeUtils();
	assert.deepEqual(bootstrap({ saved: "light", systemDark: true }), { classes: ["light"], themeColor: ["#f6f8fc", "#f6f8fc"] });
	assert.deepEqual(bootstrap({ saved: "dark", systemDark: false }), { classes: ["dark"], themeColor: ["#202124", "#202124"] });
});

test("a saved system preference follows the system", async () => {
	await loadThemeUtils();
	assert.deepEqual(bootstrap({ saved: "system", systemDark: true }), { classes: ["dark"], themeColor: ["#202124", "#202124"] });
	assert.deepEqual(bootstrap({ saved: "system", systemDark: false }), { classes: ["light"], themeColor: ["#f6f8fc", "#f6f8fc"] });
});

test("an unknown or unreadable preference falls back to dark", async () => {
	await loadThemeUtils();
	assert.deepEqual(bootstrap({ saved: "blue", systemDark: false }), { classes: ["dark"], themeColor: ["#202124", "#202124"] });
	assert.deepEqual(bootstrap({ storageBroken: true }), { classes: ["dark"], themeColor: ["#202124", "#202124"] });
});
