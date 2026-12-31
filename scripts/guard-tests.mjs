// Tests of the guards and the clean-up in scripts/check.sh and scripts/test-in-vm.sh. A stand-in
// takes the place of docker, so they show what the scripts would ask Docker to do.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	chmodSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

const projectFolder = resolve(import.meta.dirname, "..");
const dockerStandIn = join(projectFolder, "scripts/docker-stand-in.sh");
// The socket is lent to a container only once the launcher trusts the test machine.
const socketVolume = "--volume /var/run/docker.sock";
const testRun = "tar -xf -";
const homeFolderProbe = "if [ -e ";
const socketGroupCall = "stat --format=%g";

function newFolder() {
	return mkdtempSync(join(tmpdir(), "guard-test-"));
}

function writeProjectFile(project, path, content = "made-up\n") {
	const file = join(project, path);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, content);
}

// A project that holds only the launcher and, empty, the files that it copies.
function newProject() {
	const project = newFolder();
	writeProjectFile(project, ".dockerignore", "");
	writeProjectFile(project, "Dockerfile", "");
	writeProjectFile(project, "compose.yaml", "");
	writeProjectFile(project, "compose.smoke-test.yaml", "");
	mkdirSync(join(project, "backend"));
	mkdirSync(join(project, "frontend"));
	mkdirSync(join(project, "scripts"));
	const launcher = join(projectFolder, "scripts/check.sh");
	copyFileSync(launcher, join(project, "scripts/check.sh"));
	return project;
}

function listArchive(archive, listOption) {
	if (!existsSync(archive)) {
		return [];
	}
	const listing = spawnSync("tar", [listOption, archive], { encoding: "utf8" });
	return listing.stdout.split("\n");
}

// Runs a script with the stand-in as docker and only the variables that a test names.
function runScript(
	script,
	variables = {},
	{ system = "Linux", project = projectFolder } = {},
) {
	const folder = newFolder();
	symlinkSync(dockerStandIn, join(folder, "docker"));
	const unameStandIn = join(folder, "uname");
	writeFileSync(unameStandIn, `#!/bin/sh\necho ${system}\n`);
	chmodSync(unameStandIn, 0o755);
	// The test steps start these tests with node; inside a test that must do nothing.
	const nodeStandIn = join(folder, "node");
	writeFileSync(nodeStandIn, "#!/bin/sh\n");
	chmodSync(nodeStandIn, 0o755);
	const callsFile = join(folder, "calls");
	writeFileSync(callsFile, "");
	const copyFile = join(folder, "copy.tar");

	const env = {
		PATH: `${folder}:/usr/bin:/bin`,
		HOME: "/home/developer",
		STAND_IN_CALLS: callsFile,
		STAND_IN_COPY: copyFile,
		...variables,
	};
	const scriptPath = resolve(project, script);
	const result = spawnSync("/bin/bash", [scriptPath], {
		env,
		encoding: "utf8",
	});

	const calls = readFileSync(callsFile, "utf8");
	const callLines = calls.split("\n");
	return {
		status: result.status,
		errors: result.stderr,
		calls,
		probeCall: callLines.find((call) => call.includes(homeFolderProbe)),
		socketGroupCall: callLines.find((call) => call.includes(socketGroupCall)),
		copiedNames: listArchive(copyFile, "-tf"),
		copiedDetails: listArchive(copyFile, "-tvf"),
	};
}

// The normal case: the guards must not stop a test machine that is set up safely.
test("the launcher runs the tests when the test machine hides the home folder", () => {
	const run = runScript("scripts/check.sh");

	assert.equal(run.status, 0, run.errors);
	assert.ok(run.calls.includes(testRun));
});

// Test code must not reach the computer's own Docker, only the virtual machine's.
test("on a developer's computer every container runs on the test virtual machine", () => {
	const run = runScript("scripts/check.sh", {}, { system: "Darwin" });

	const runCalls = run.calls
		.split("\n")
		.filter((call) => / run /.test(` ${call}`));
	// The home folder probe, the socket's group and the test steps.
	assert.equal(runCalls.length, 3);
	for (const call of runCalls) {
		assert.match(call, /^--context colima-tests run /);
	}
});

// The guard only protects if it asks about the real home folder.
test("the launcher asks the test machine about the developer's home folder", () => {
	const run = runScript("scripts/check.sh");

	assert.match(run.probeCall, / sh \/test-vm\/home\/developer$/);
});

// The probe must see the machine's own files and must not be able to change them.
test("the home folder probe looks at the test machine's root, read-only", () => {
	const run = runScript("scripts/check.sh");

	assert.ok(run.probeCall.includes("--volume /:/test-vm:ro "));
});

// A folder that a normal user may not look into would wrongly pass as hidden.
test("the home folder probe runs as root", () => {
	const run = runScript("scripts/check.sh");

	assert.ok(run.probeCall.includes("--user 0 "));
});

// This container only reads the socket's group, so it gets no root rights to misuse.
test("the container that reads the socket's group runs as a normal user", () => {
	const run = runScript("scripts/check.sh");

	assert.ok(run.socketGroupCall.includes("--user node "));
});

// Colima shares the home folder by default, and whoever controls its Docker could read it.
test("the launcher refuses a test machine that sees the home folder", () => {
	const run = runScript("scripts/check.sh", {
		STAND_IN_HOME_VISIBILITY: "visible",
	});

	assert.equal(run.status, 1);
	assert.match(run.errors, /can see \/home\/developer/);
	assert.ok(!run.calls.includes(socketVolume));
});

// The developer should learn from the message how to fix a stopped test machine.
test("a test machine that does not answer comes with the advice to start it", () => {
	const run = runScript("scripts/check.sh", { STAND_IN_INFO_STATUS: "1" });

	assert.equal(run.status, 1);
	assert.match(run.errors, /does not answer/);
	assert.match(run.errors, /colima start tests/);
	assert.ok(!run.calls.includes("run "));
});

// CI has no Colima, so that advice would mislead.
test("a CI runner whose Docker does not answer gets no advice about Colima", () => {
	const run = runScript("scripts/check.sh", {
		STAND_IN_CONTEXT_STATUS: "1",
		STAND_IN_INFO_STATUS: "1",
		GITHUB_ACTIONS: "true",
	});

	assert.equal(run.status, 1);
	assert.match(run.errors, /does not answer/);
	assert.doesNotMatch(run.errors, /colima/);
});

// Otherwise the pre-commit check and CI would pass a failing commit.
test("the launcher fails when the test steps fail", () => {
	const run = runScript("scripts/check.sh", { STAND_IN_TEST_STATUS: "3" });

	assert.equal(run.status, 3);
});

// CI has no test machine, and its runner is thrown away after the job.
test("a Linux CI runner without a test machine uses its own Docker", () => {
	const run = runScript("scripts/check.sh", {
		STAND_IN_CONTEXT_STATUS: "1",
		GITHUB_ACTIONS: "true",
	});

	assert.equal(run.status, 0, run.errors);
	assert.ok(run.calls.includes(testRun));
	assert.ok(!run.calls.includes("--context colima-tests"));
});

// A variable set by hand on a developer's computer must not switch the protection off.
test("the CI variable does not give the computer's Docker to the tests", () => {
	const run = runScript(
		"scripts/check.sh",
		{ STAND_IN_CONTEXT_STATUS: "1", GITHUB_ACTIONS: "true" },
		{ system: "Darwin" },
	);

	assert.equal(run.status, 1);
	assert.match(run.errors, /test virtual machine is missing/);
	assert.ok(!run.calls.includes("run "));
});

// A developer's Linux computer is not thrown away like a CI runner, so it needs the machine.
test("Linux without a test machine is refused outside CI", () => {
	const run = runScript("scripts/check.sh", { STAND_IN_CONTEXT_STATUS: "1" });

	assert.equal(run.status, 1);
	assert.match(run.errors, /test virtual machine is missing/);
	assert.ok(!run.calls.includes("run "));
});

// Without this message a missing docker command is reported as a missing test machine.
test("the launcher says when the docker command is missing", () => {
	// Only what the launcher needs before it looks for docker.
	const commands = newFolder();
	symlinkSync("/usr/bin/dirname", join(commands, "dirname"));

	const run = runScript("scripts/check.sh", { PATH: commands });

	assert.equal(run.status, 1);
	assert.match(run.errors, /docker command is missing/);
});

// The tests run on the copy, so a source left out of it would go unchecked.
test("the sources are copied to the test machine", () => {
	const project = newProject();
	writeProjectFile(project, "frontend/src/made-up.ts");

	const run = runScript("scripts/check.sh", {}, { project });

	assert.ok(run.copiedNames.includes("frontend/src/made-up.ts"), run.errors);
});

const leftOutFiles = [
	// Java build results: the check's container builds its own.
	"backend/target/made-up.txt",
	// Packages installed on the computer: the check's container installs its own.
	"frontend/node_modules/made-up.txt",
	// An earlier page build: the check's container builds the page itself.
	"frontend/dist/made-up.txt",
	// The one environment file name that may be written here: it holds examples, not secrets.
	"backend/.env.example",
	// Certificates and private keys are secrets and must not reach test code.
	"backend/made-up.pem",
	"frontend/made-up.key",
];
for (const leftOutFile of leftOutFiles) {
	test(`${leftOutFile} stays out of the copy`, () => {
		const project = newProject();
		writeProjectFile(project, leftOutFile);

		const run = runScript("scripts/check.sh", {}, { project });

		assert.ok(run.copiedNames.includes("scripts/check.sh"), run.errors);
		assert.ok(!run.copiedNames.includes(leftOutFile));
	});
}

// Test code can be edited freely and has internet access, so it gets only the listed paths.
test("a folder that the launcher does not list stays out of the copy", () => {
	const project = newProject();
	writeProjectFile(project, "notes/made-up.txt");

	const run = runScript("scripts/check.sh", {}, { project });

	assert.ok(run.copiedNames.includes("scripts/check.sh"), run.errors);
	assert.ok(!run.copiedNames.includes("notes/made-up.txt"));
});

// A link must not bring a file from elsewhere on the computer into the test machine.
test("a symbolic link is copied as a link, without the file behind it", () => {
	const project = newProject();
	const outsideFile = join(newFolder(), "outside.txt");
	writeFileSync(outsideFile, "made-up\n");
	symlinkSync(outsideFile, join(project, "frontend/link"));

	const run = runScript("scripts/check.sh", {}, { project });

	const linkLine = run.copiedDetails.find((line) =>
		line.includes("frontend/link"),
	);
	assert.match(linkLine, /^l.* -> .*outside\.txt$/);
});

const asTestRunner = { PLAN_SCHEME_TEST_RUNNER: "true" };

// Every run tags its own images, so they would pile up on the test machine.
test("the test steps remove this run's check images", () => {
	const run = runScript("scripts/test-in-vm.sh", asTestRunner);

	assert.equal(run.status, 0, run.errors);
	assert.match(
		run.calls,
		/^image rm --force plan-scheme-page-checks:\S+ plan-scheme-java-checks:\S+$/m,
	);
});

// Left behind, each run's containers and image would pile up too.
test("the test steps remove the smoke test's containers and image", () => {
	const run = runScript("scripts/test-in-vm.sh", asTestRunner);

	assert.match(run.calls, / down --rmi local --remove-orphans$/m);
});

// A failure needs its logs to be understood, and cleaning up must not turn it into a pass.
test("a failed smoke test shows the logs, cleans up and still fails", () => {
	const run = runScript("scripts/test-in-vm.sh", {
		...asTestRunner,
		STAND_IN_SMOKE_TEST_STATUS: "3",
	});

	assert.equal(run.status, 3);
	assert.match(run.calls, / logs$/m);
	assert.match(run.calls, / down --rmi local --remove-orphans$/m);
	assert.match(run.calls, /^image rm --force /m);
});

// A build cannot fetch a missing base image from inside the test container (no CA certificates),
// so the Docker daemon must have pulled each one before the first build.
test("missing base images are pulled before the first build", () => {
	const run = runScript("scripts/test-in-vm.sh", {
		...asTestRunner,
		STAND_IN_IMAGE_INSPECT_STATUS: "1",
	});

	const beforeBuild = run.calls.split(/^build /m)[0];
	assert.match(beforeBuild, /^pull --quiet node:[\w.-]+$/m);
	assert.match(beforeBuild, /^pull --quiet eclipse-temurin:[\w.]+-jdk-\w+$/m);
	assert.match(beforeBuild, /^pull --quiet eclipse-temurin:[\w.]+-jre-\w+$/m);
});

// A pull asks the registry, so an image that is already there must not cost that call on every run.
test("base images that are already there are not pulled", () => {
	const run = runScript("scripts/test-in-vm.sh", asTestRunner);

	assert.equal(run.status, 0, run.errors);
	assert.match(run.calls, /^image inspect /m);
	assert.doesNotMatch(run.calls, /^pull /m);
});

// A later FROM can name an earlier build stage, such as page-dependencies. No registry has
// that name, so pulling it would fail the run: only the Node, JDK and JRE images may be pulled.
test("only the Node, JDK and JRE base images are pulled, never a build stage", () => {
	const run = runScript("scripts/test-in-vm.sh", {
		...asTestRunner,
		STAND_IN_IMAGE_INSPECT_STATUS: "1",
	});

	const pulls = run.calls.matchAll(/^pull --quiet (.+)$/gm);
	// The stand-in never keeps a pulled image, so one that two stages use is pulled twice.
	const images = [...new Set([...pulls].map((pull) => pull[1]))].sort();
	assert.equal(images.length, 3, images.join(", "));
	assert.match(images[0], /^eclipse-temurin:[\w.]+-jdk-\w+$/);
	assert.match(images[1], /^eclipse-temurin:[\w.]+-jre-\w+$/);
	assert.match(images[2], /^node:[\w.-]+$/);
});

// Stopping early must not leave images behind.
test("a run that fails before the smoke test still removes its images", () => {
	const run = runScript("scripts/test-in-vm.sh", {
		...asTestRunner,
		STAND_IN_BUILD_STATUS: "3",
	});

	assert.equal(run.status, 3);
	assert.match(run.calls, /^image rm --force /m);
	assert.doesNotMatch(run.calls, / down /);
});

// Containers left running must not go unnoticed.
test("containers that cannot be removed fail a run that otherwise passed", () => {
	const run = runScript("scripts/test-in-vm.sh", {
		...asTestRunner,
		STAND_IN_DOWN_STATUS: "1",
	});

	assert.equal(run.status, 1);
	assert.match(
		run.errors,
		/containers of the Compose project \S+ could not be removed/,
	);
	assert.match(run.calls, /^image rm --force /m);
});

// Images left behind must not go unnoticed either.
test("check images that cannot be removed fail a run that otherwise passed", () => {
	const run = runScript("scripts/test-in-vm.sh", {
		...asTestRunner,
		STAND_IN_IMAGE_REMOVAL_STATUS: "1",
	});

	assert.equal(run.status, 1);
	assert.match(run.errors, /check images could not be removed/);
});

// The image is named in two files, and the checks must use the Node that builds the page.
test("the launcher and the page's build use the same Node image", () => {
	const launcher = readFileSync(
		join(projectFolder, "scripts/check.sh"),
		"utf8",
	);
	const dockerfile = readFileSync(join(projectFolder, "Dockerfile"), "utf8");

	const launcherImage = launcher.match(/^test_runner_image="(.+)"$/m)?.[1];
	const buildImage = dockerfile.match(/^FROM (node:\S+) AS /m)?.[1];

	assert.ok(launcherImage);
	assert.equal(launcherImage, buildImage);
});

// Run directly on a developer's computer, the steps would control its own Docker.
test("the test steps refuse to run without the launcher's variable", () => {
	const run = runScript("scripts/test-in-vm.sh");

	assert.equal(run.status, 1);
	assert.match(run.errors, /Run scripts\/check\.sh instead/);
	assert.equal(run.calls, "");
});

// A second guard: the variable alone, set by hand, must not be enough.
test("the test steps refuse to run outside a container", () => {
	// These tests run in a container, so a copy of the script looks for a marker file that
	// is not there, as on a developer's computer.
	const script = join(projectFolder, "scripts/test-in-vm.sh");
	const steps = readFileSync(script, "utf8");
	assert.ok(steps.includes("/.dockerenv"));
	const stepsOutsideContainer = steps.replace("/.dockerenv", "/no-such-marker");
	const project = newFolder();
	writeProjectFile(project, "scripts/test-in-vm.sh", stepsOutsideContainer);

	const run = runScript(
		"scripts/test-in-vm.sh",
		{ PLAN_SCHEME_TEST_RUNNER: "true" },
		{ project },
	);

	assert.equal(run.status, 1);
	assert.match(run.errors, /Run scripts\/check\.sh instead/);
	assert.equal(run.calls, "");
});
