import assert from "node:assert/strict";
import test from "node:test";
import { loadApp } from "./helpers/real-db.mjs";

const { app, newDatabase } = await loadApp("license-plan-override", `
	export { activateLicense, deactivateLicense, getLicenseEntitlements, getLicenseStatus } from "./src/lib/licenses/service.ts";
	export { isTeamMailboxSharingEnabled } from "./src/lib/mailboxes/access-utils.ts";
`);
const { activateLicense, deactivateLicense, getLicenseEntitlements, getLicenseStatus, isTeamMailboxSharingEnabled } = app;

const stored = (sqlite) => ({ ...sqlite.prepare("SELECT plan, state, seat_limit FROM license_settings WHERE id = 'default'").get() });

test("without LICENSE_PLAN the stored license decides", async (t) => {
	const { env, db, sqlite } = await newDatabase(t);
	const status = await getLicenseStatus(env);
	assert.equal(status.plan, "community");
	assert.equal(status.active, false);
	assert.deepEqual(await getLicenseEntitlements(env), {
		plan: "community", canCustomizeBranding: false, canManageAccounts: false, canShareMailboxes: false, accountSeatLimit: null, canForwardEmail: false,
	});
	assert.equal(await isTeamMailboxSharingEnabled(db), false);
	assert.deepEqual(stored(sqlite), { plan: "community", state: "inactive", seat_limit: 1 });
});

test("LICENSE_PLAN=team activates Team without a key and stores it for the mailbox sharing reader", async (t) => {
	const { env, db, sqlite } = await newDatabase(t);
	const pinned = { ...env, LICENSE_PLAN: " Team " };
	const status = await getLicenseStatus(pinned);
	assert.deepEqual({ plan: status.plan, state: status.state, active: status.active, seatLimit: status.seatLimit }, { plan: "team", state: "active", active: true, seatLimit: null });
	assert.deepEqual(await getLicenseEntitlements(pinned), {
		plan: "team", canCustomizeBranding: true, canManageAccounts: true, canShareMailboxes: true, accountSeatLimit: null, canForwardEmail: true,
	});
	// The row is what the readers of license_settings go by, so it says the same.
	assert.deepEqual(stored(sqlite), { plan: "team", state: "active", seat_limit: null });
	assert.equal(await isTeamMailboxSharingEnabled(db), true);

	// Later requests find the plan stored and only read.
	const first = stored(sqlite);
	await getLicenseStatus(pinned);
	assert.deepEqual(stored(sqlite), first);
});

test("LICENSE_PLAN=pro activates Pro, which does not share mailboxes", async (t) => {
	const { env, db } = await newDatabase(t);
	const entitlements = await getLicenseEntitlements({ ...env, LICENSE_PLAN: "pro" });
	assert.deepEqual(entitlements, {
		plan: "pro", canCustomizeBranding: true, canManageAccounts: true, canShareMailboxes: false, accountSeatLimit: null, canForwardEmail: true,
	});
	assert.equal(await isTeamMailboxSharingEnabled(db), false);
});

test("LICENSE_PLAN lifts a stored license that is no longer active", async (t) => {
	const { env, sqlite } = await newDatabase(t, `
		INSERT INTO license_settings (id, instance_id, plan, state, seat_limit, features, updated_at)
		VALUES ('default', 'license-plan-test', 'pro', 'expired', 3, '[]', 1);
	`);
	const status = await getLicenseStatus({ ...env, LICENSE_PLAN: "team" });
	assert.deepEqual({ plan: status.plan, state: status.state, active: status.active, seatLimit: status.seatLimit }, { plan: "team", state: "active", active: true, seatLimit: null });
	assert.deepEqual(stored(sqlite), { plan: "team", state: "active", seat_limit: null });
});

test("a value that is neither pro nor team changes nothing", async (t) => {
	const { env, db, sqlite } = await newDatabase(t);
	const untouched = { ...env, LICENSE_PLAN: "enterprise" };
	assert.equal((await getLicenseStatus(untouched)).active, false);
	assert.equal(await isTeamMailboxSharingEnabled(db), false);
	assert.deepEqual(stored(sqlite), { plan: "community", state: "inactive", seat_limit: 1 });
});

test("while LICENSE_PLAN is set, license actions are refused without calling Paymug", async (t) => {
	const { env } = await newDatabase(t);
	let calls = 0;
	t.mock.method(globalThis, "fetch", async () => {
		calls += 1;
		return Response.json({});
	});
	await assert.rejects(activateLicense({ ...env, LICENSE_PLAN: "team" }, "MAILFLARE-TEST-KEY", "https://mail.example.com", "pro"), /LICENSE_PLAN is set/);
	assert.equal(calls, 0);
});

test("once LICENSE_PLAN is unset, the plan it stored stays until it is deactivated without calling Paymug", async (t) => {
	const { env, db, sqlite } = await newDatabase(t);
	await getLicenseStatus({ ...env, LICENSE_PLAN: "team" });
	let calls = 0;
	t.mock.method(globalThis, "fetch", async () => {
		calls += 1;
		return Response.json({});
	});

	assert.equal((await getLicenseStatus(env)).active, true);
	await deactivateLicense(env);
	assert.equal(calls, 0);
	assert.equal((await getLicenseStatus(env)).active, false);
	assert.equal(await isTeamMailboxSharingEnabled(db), false);
	assert.deepEqual(stored(sqlite), { plan: "community", state: "deactivated", seat_limit: 1 });
});
