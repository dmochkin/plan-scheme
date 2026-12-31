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
  runs_in_test_vm=true
elif [ "${GITHUB_ACTIONS:-}" = "true" ]; then
  docker_for_tests=(docker)
  runs_in_test_vm=false
else
  echo "The test virtual machine is missing (Docker context $test_vm_context). README.md says how to create it." >&2
  exit 1
fi
if ! "${docker_for_tests[@]}" info >/dev/null 2>&1; then
  echo "The tests' Docker does not answer. Start the test virtual machine: colima start tests" >&2
  exit 1
fi

echo "Page: code style, TypeScript check and tests"
"${docker_for_tests[@]}" build --quiet --target page-checks --tag plan-scheme-page-checks .

# Colima shares the home folder unless the virtual machine was created without it. Whoever
# controls its Docker could then read the folder, so nothing gets that control before this.
if [ "$runs_in_test_vm" = true ]; then
  home_in_test_vm=$("${docker_for_tests[@]}" run --rm --volume /:/test-vm:ro \
    plan-scheme-page-checks \
    sh -c 'if [ -e "/test-vm$1" ]; then echo visible; else echo hidden; fi' sh "$HOME")
  if [ "$home_in_test_vm" != "hidden" ]; then
    echo "The test virtual machine can see $HOME. Create it again with --mount none (README.md)." >&2
    exit 1
  fi
fi

"${docker_for_tests[@]}" run --rm plan-scheme-page-checks

echo "Java app: code style and tests"
"${docker_for_tests[@]}" build --quiet --target java-checks --tag plan-scheme-java-checks .
# compose.yaml is where the database's version is pinned.
postgres_image=$("${docker_for_tests[@]}" compose --file compose.yaml config --images database)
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
  --env POSTGRES_IMAGE="$postgres_image" \
  plan-scheme-java-checks

echo "Whole app: the built image serves the page and answers /health"
smoke_test_project="plan-scheme-smoke-test"
smoke_test_compose=("${docker_for_tests[@]}" compose --project-name "$smoke_test_project"
  --file compose.yaml --file compose.smoke-test.yaml)

# Runs however the script ends from here on, so that a failed start also shows its logs.
finish_smoke_test() {
  local exit_status=$?
  if [ "$exit_status" -ne 0 ]; then
    "${smoke_test_compose[@]}" logs >&2 || echo "The smoke test's logs could not be read." >&2
  fi
  if ! "${smoke_test_compose[@]}" down --remove-orphans; then
    echo "The containers of the Compose project $smoke_test_project could not be removed." >&2
    exit_status=1
  fi
  exit "$exit_status"
}
trap finish_smoke_test EXIT

"${smoke_test_compose[@]}" up --build --detach
"${docker_for_tests[@]}" run --rm --interactive \
  --network "${smoke_test_project}_default" \
  plan-scheme-page-checks node --input-type=module - <scripts/smoke-test.mjs
