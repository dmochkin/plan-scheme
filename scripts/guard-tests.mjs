// Tests of the guards in scripts/check.sh and scripts/test-in-vm.sh. A stand-in takes the place of
// docker, so they show what the scripts would ask Docker to do.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	chmodSync,
	mkdtempSync,
	readFileSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const projectFolder = resolve(import.meta.dirname, "..");
const dockerStandIn = join(projectFolder, "scripts/docker-stand-in.sh");
// The socket is lent to a container only once the launcher trusts the test machine.
const socketVolume = "--volume /var/run/docker.sock";
const testRun = "tar -xf -";

// Runs a script with the stand-in as docker and only the variables that a test names.
function runScript(script, variables = {}, { system = "Linux" } = {}) {
	const folder = mkdtempSync(join(tmpdir(), "guard-test-"));
	symlinkSync(dockerStandIn, join(folder, "docker"));
	const unameStandIn = join(folder, "uname");
	writeFileSync(unameStandIn, `#!/bin/sh\necho ${system}\n`);
	chmodSync(unameStandIn, 0o755);
	const callsFile = join(folder, "calls");
	writeFileSync(callsFile, "");

	const env = {
		PATH: `${folder}:/usr/bin:/bin`,
		HOME: "/home/developer",
		STAND_IN_CALLS: callsFile,
		...variables,
	};
	const scriptPath = join(projectFolder, script);
	const result = spawnSync("/bin/bash", [scriptPath], {
		env,
		encoding: "utf8",
	});

	const calls = readFileSync(callsFile, "utf8");
	return { status: result.status, errors: result.stderr, calls };
}

test("the launcher runs the tests when the test machine hides the home folder", () => {
	const run = runScript("scripts/check.sh");

	assert.equal(run.status, 0, run.errors);
	assert.ok(run.calls.includes(testRun));
});

test("the launcher asks the test machine about the developer's home folder", () => {
	const run = runScript("scripts/check.sh");

	assert.ok(run.calls.includes("sh /test-vm/home/developer"));
});

test("the launcher refuses a test machine that sees the home folder", () => {
	const run = runScript("scripts/check.sh", {
		STAND_IN_HOME_VISIBILITY: "visible",
	});

	assert.equal(run.status, 1);
	assert.match(run.errors, /can see \/home\/developer/);
	assert.ok(!run.calls.includes(socketVolume));
});

test("the launcher fails when the test steps fail", () => {
	const run = runScript("scripts/check.sh", { STAND_IN_TEST_STATUS: "3" });

	assert.equal(run.status, 3);
});

test("a Linux CI runner without a test machine uses its own Docker", () => {
	const run = runScript("scripts/check.sh", {
		STAND_IN_CONTEXT_STATUS: "1",
		GITHUB_ACTIONS: "true",
	});

	assert.equal(run.status, 0, run.errors);
	assert.ok(run.calls.includes(testRun));
	assert.ok(!run.calls.includes("--context colima-tests"));
});

test("the CI variable does not give a Mac's Docker to the tests", () => {
	const run = runScript(
		"scripts/check.sh",
		{ STAND_IN_CONTEXT_STATUS: "1", GITHUB_ACTIONS: "true" },
		{ system: "Darwin" },
	);

	assert.equal(run.status, 1);
	assert.match(run.errors, /test virtual machine is missing/);
	assert.ok(!run.calls.includes("run "));
});

test("Linux without a test machine is refused outside CI", () => {
	const run = runScript("scripts/check.sh", { STAND_IN_CONTEXT_STATUS: "1" });

	assert.equal(run.status, 1);
	assert.match(run.errors, /test virtual machine is missing/);
	assert.ok(!run.calls.includes("run "));
});

test("the launcher says when the docker command is missing", () => {
	const run = runScript("scripts/check.sh", { PATH: "/usr/bin:/bin" });

	assert.equal(run.status, 1);
	assert.match(run.errors, /docker command is missing/);
});

test("the test steps refuse to be run directly", () => {
	const run = runScript("scripts/test-in-vm.sh");

	assert.equal(run.status, 1);
	assert.match(run.errors, /Run scripts\/check\.sh instead/);
	assert.equal(run.calls, "");
});
