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

page_checks_image="plan-scheme-page-checks"
java_checks_image="plan-scheme-java-checks"
# The check images also do small jobs besides the checks, so that no further image is needed.
home_folder_probe_image="$page_checks_image"
socket_group_probe_image="$java_checks_image"
smoke_test_client_image="$page_checks_image"

# Colima shares the home folder unless the virtual machine was created without it. Whoever
# controls its Docker could then read the folder, so nothing gets that control before this.
stop_if_test_vm_sees_home_folder() {
  local vm_root_in_container="/test-vm"
  local home_folder_in_container="$vm_root_in_container$HOME"
  local print_visibility='if [ -e "$1" ]; then echo visible; else echo hidden; fi'
  local home_folder_visibility

  # As root: a folder that a normal user may not look into would otherwise pass as hidden.
  # The "sh" before the folder is the name of the inline script, so that the folder is its $1.
  home_folder_visibility=$("${docker_for_tests[@]}" run --rm --user 0 \
    --volume "/:$vm_root_in_container:ro" \
    "$home_folder_probe_image" \
    sh -c "$print_visibility" sh "$home_folder_in_container")

  if [ "$home_folder_visibility" != "hidden" ]; then
    echo "The test virtual machine can see $HOME. Create it again with --mount none (README.md)." >&2
    exit 1
  fi
}

if docker context inspect "$test_vm_context" >/dev/null 2>&1; then
  docker_for_tests=(docker --context "$test_vm_context")
  runs_in_test_vm=true
elif [ "${GITHUB_ACTIONS:-}" = "true" ] && [ "$(uname -s)" = "Linux" ]; then
  # GitHub's runners are Linux. The system is checked so that the variable alone can never
  # hand a Mac's Docker Desktop to the tests.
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
"${docker_for_tests[@]}" build --quiet --target page-checks --tag "$page_checks_image" .
if [ "$runs_in_test_vm" = true ]; then
  stop_if_test_vm_sees_home_folder
fi
"${docker_for_tests[@]}" run --rm "$page_checks_image"

echo "Java app: code style and tests"
"${docker_for_tests[@]}" build --quiet --target java-checks --tag "$java_checks_image" .
# compose.yaml is where the database's version is pinned.
postgres_image=$("${docker_for_tests[@]}" compose --file compose.yaml config --images database)
# The tests run as a normal user, who needs the socket's group to use Docker.
socket_group=$("${docker_for_tests[@]}" run --rm \
  --volume "$docker_socket:$docker_socket" \
  "$socket_group_probe_image" stat --format=%g "$docker_socket")
# With the host's network the tests reach their Postgres on localhost.
"${docker_for_tests[@]}" run --rm \
  --network host \
  --group-add "$socket_group" \
  --volume "$docker_socket:$docker_socket" \
  --volume "$maven_cache_volume:/home/ubuntu/.m2" \
  --env TESTCONTAINERS_HOST_OVERRIDE=localhost \
  --env POSTGRES_IMAGE="$postgres_image" \
  "$java_checks_image"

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
# The test runs from a copy in the image, on the network that Compose made for the project.
"${docker_for_tests[@]}" run --rm \
  --network "${smoke_test_project}_default" \
  "$smoke_test_client_image" node smoke-test.mjs
