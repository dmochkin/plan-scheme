// Run by scripts/test-in-vm.sh inside the app's network, against the built image with its database.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

const appUrl = "http://app:8080";
const startLimitMs = 60_000;
const requestLimitMs = 5_000;
const retryPauseMs = 500;

async function fetchFromApp(path, limitMs = requestLimitMs) {
	const signal = AbortSignal.timeout(limitMs);
	return fetch(`${appUrl}${path}`, { signal });
}

// Any answer ends the wait, even an error status: what the app answers is for the tests to judge.
async function waitUntilAppAnswers() {
	const startDeadline = Date.now() + startLimitMs;
	let lastError;
	while (Date.now() < startDeadline) {
		// The deadline can pass just after the loop's check, and a time limit must not be negative.
		const timeLeftMs = Math.max(startDeadline - Date.now(), 0);
		const attemptLimitMs = Math.min(requestLimitMs, timeLeftMs);
		try {
			await fetchFromApp("/health", attemptLimitMs);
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

// The other checks never run the built image: it must start with a real database and be healthy.
test("/health answers 200 UP", async () => {
	const response = await fetchFromApp("/health");

	assert.equal(response.status, 200);
	const health = await response.json();
	assert.deepEqual(health, { status: "UP" });
});

// Proves that the page's build ended up in the jar and that the image serves it.
test("/ answers 200 with the page", async () => {
	const response = await fetchFromApp("/");

	assert.equal(response.status, 200);
	const page = await response.text();
	assert.match(page, /<div id="root">/);
});

// Without its script the page stays blank, so the image must serve that file too.
test("the script that the page names answers 200 as JavaScript", async () => {
	const pageResponse = await fetchFromApp("/");
	const page = await pageResponse.text();
	const scriptTagMatch = page.match(/<script [^>]*src="([^"]+)"/);
	assert.ok(scriptTagMatch, "the page names its script");
	const scriptPath = scriptTagMatch[1];

	const response = await fetchFromApp(scriptPath);

	assert.equal(response.status, 200);
	const contentType = response.headers.get("content-type");
	assert.match(contentType, /^text\/javascript\b/);
});
