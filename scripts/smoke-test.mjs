// Run by scripts/check.sh inside the app's network, against the built image with its database.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

const appUrl = "http://app:8080";
const startLimitMs = 60_000;
const requestLimitMs = 5_000;
const retryPauseMs = 500;

async function get(path, limitMs = requestLimitMs) {
	const signal = AbortSignal.timeout(limitMs);
	return fetch(`${appUrl}${path}`, { signal });
}

async function waitUntilAppAnswers() {
	const startDeadline = Date.now() + startLimitMs;
	let lastError;
	while (Date.now() < startDeadline) {
		const timeLeftMs = Math.max(startDeadline - Date.now(), 0);
		const attemptLimitMs = Math.min(requestLimitMs, timeLeftMs);
		try {
			await get("/health", attemptLimitMs);
			return;
		} catch (error) {
			lastError = error;
			await sleep(retryPauseMs);
		}
	}
	const startLimitSeconds = startLimitMs / 1000;
	const message = `The app did not answer within ${startLimitSeconds} seconds.`;
	throw new Error(message, { cause: lastError });
}

before(waitUntilAppAnswers);

test("/health answers 200 UP while the database runs", async () => {
	const response = await get("/health");

	assert.equal(response.status, 200);
	const health = await response.json();
	assert.deepEqual(health, { status: "UP" });
});

test("/ answers 200 with the page", async () => {
	const response = await get("/");

	assert.equal(response.status, 200);
	const page = await response.text();
	assert.match(page, /<div id="root">/);
});

test("the script that the page names answers 200", async () => {
	const pageResponse = await get("/");
	const page = await pageResponse.text();
	const scriptTag = page.match(/<script [^>]*src="([^"]+)"/);
	assert.ok(scriptTag, "the page names its script");
	const scriptPath = scriptTag[1];

	const response = await get(scriptPath);

	assert.equal(response.status, 200);
});
