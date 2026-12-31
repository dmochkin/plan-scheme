// Run by scripts/check.sh inside the app's network: the built image must serve the page with its
// script, and answer the health check while its database runs.
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";

const appUrl = "http://app:8080";
const startDeadline = Date.now() + 60_000;
const requestLimitMs = 5_000;

async function get(path) {
	const response = await fetch(`${appUrl}${path}`, {
		signal: AbortSignal.timeout(requestLimitMs),
	});
	assert.equal(response.status, 200, `status of ${path}`);
	return response.text();
}

async function waitUntilAppAnswers() {
	let lastError;
	while (Date.now() < startDeadline) {
		const timeLeftMs = Math.max(startDeadline - Date.now(), 0);
		try {
			await fetch(`${appUrl}/health`, {
				signal: AbortSignal.timeout(Math.min(requestLimitMs, timeLeftMs)),
			});
			return;
		} catch (error) {
			lastError = error;
			await sleep(500);
		}
	}
	throw new Error("The app did not answer within 60 seconds.", {
		cause: lastError,
	});
}

await waitUntilAppAnswers();

const health = await get("/health");
assert.deepEqual(JSON.parse(health), { status: "UP" });

const page = await get("/");
const scriptPath = page.match(/<script [^>]*src="([^"]+)"/)?.[1];
assert.ok(scriptPath, "the page names its script");
await get(scriptPath);

console.log("The page and /health answer.");
