import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");

// This fork shows visitors a plain sign-in screen. The upstream landing page (headline, mock inbox) and
// the sign-in tagline describe the product, so none of them may come back through a merge.
test("the site root is the sign-in screen and nothing else", () => {
	const page = read("src/app/page.tsx");
	assert.match(page, /<SignInPage \/>/);
	assert.doesNotMatch(page, /headline|subheadline|heroMessages|home\./);
});

test("the sign-in screen and the page metadata carry no description of the product", () => {
	const client = read("src/app/(auth)/login/login-client.tsx");
	assert.doesNotMatch(client, /auth\.signInDescription/);
	// Adding another account keeps its own explanation; it says nothing about what the installation is.
	assert.match(client, /auth\.addDescription/);
	assert.doesNotMatch(read("src/app/layout.tsx"), /description:\s*"/);
	assert.doesNotMatch(read("src/app/manifest.ts"), /description:/);
});

test("the landing copy and the sign-in tagline are gone from every catalog", () => {
	const catalogs = ["src/lib/i18n/en.json", ...readdirSync(join(root, "public/locales")).filter((file) => file.endsWith(".json")).map((file) => "public/locales/" + file)];
	assert.equal(catalogs.length, 34);
	for (const file of catalogs) {
		const catalog = JSON.parse(read(file));
		const left = Object.keys(catalog).filter((key) => key.startsWith("home.") || key === "auth.signInDescription");
		assert.deepEqual(left, [], file);
		assert.equal(typeof catalog["auth.signIn"], "string", file);
		assert.equal(typeof catalog["auth.addDescription"], "string", file);
	}
});
