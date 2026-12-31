#!/bin/bash
# The project's tests and lint, in one command. The pre-commit hook runs this before
# every commit, agents run it before handing work to the reviewer, and CI runs it on every
# pull request. Everything runs in Docker.
#
# The Java tests start their own Postgres, so they get control of Docker. On a developer's
# computer that is the Docker of the separate test virtual machine, never Docker Desktop's,
# which can reach the home folder. A CI runner is thrown away after the job, so there the
# runner's own Docker is used.

set -euo pipefail

cd "$(dirname "$0")/.."

test_vm_context="colima-tests"
maven_cache_volume="plan-scheme-maven-cache"
docker_socket="/var/run/docker.sock"

if docker context inspect "$test_vm_context" >/dev/null 2>&1; then
  docker_for_tests=(docker --context "$test_vm_context")
elif [ "${GITHUB_ACTIONS:-}" = "true" ]; then
  docker_for_tests=(docker)
else
  echo "The test virtual machine is missing (Docker context $test_vm_context). See the runbook." >&2
  exit 1
fi
if ! "${docker_for_tests[@]}" info >/dev/null 2>&1; then
  echo "The tests' Docker does not answer. Start the test virtual machine: colima start tests" >&2
  exit 1
fi

echo "Page: code style, TypeScript check and tests"
"${docker_for_tests[@]}" build --quiet --target page-checks --tag plan-scheme-page-checks .
"${docker_for_tests[@]}" run --rm plan-scheme-page-checks

echo "Java app: code style and tests"
"${docker_for_tests[@]}" build --quiet --target java-checks --tag plan-scheme-java-checks .
# The tests run as a normal user, who needs the socket's group to use Docker.
socket_group=$("${docker_for_tests[@]}" run --rm \
  --volume "$docker_socket:$docker_socket" \
  plan-scheme-java-checks stat --format=%g "$docker_socket")
# With the host's network the tests reach their Postgres on localhost.
"${docker_for_tests[@]}" run --rm \
  --network host \
  --group-add "$socket_group" \
  --volume "$docker_socket:$docker_socket" \
  --volume "$maven_cache_volume:/home/ubuntu/.m2" \
  --env TESTCONTAINERS_HOST_OVERRIDE=localhost \
  plan-scheme-java-checks
