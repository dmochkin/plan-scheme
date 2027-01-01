#!/bin/bash
# The project's tests and lint, in one command. The pre-commit hook runs this before
# every commit, agents run it before handing work to the reviewer, and CI runs it on every
# pull request.
#
# This launcher is the only part that runs on your computer, and it should rarely change. It
# sends a copy of the project into a container in the separate test virtual machine, and
# scripts/test-in-vm.sh runs the test steps there.
#
# On your computer, the other files of the project are only copied: none of them is run or
# read for what to do. So editing them cannot make this script run a command here. Keep it
# that way.
#
# A CI runner has no such virtual machine. It is thrown away after the job, so there the
# runner's own Docker is used.

set -euo pipefail

cd "$(dirname "$0")/.."

test_vm_context="colima-tests"
# The image of the container that runs the test steps. The build of the page uses it too.
test_runner_image="node:26.15.1-trixie-slim"
docker_socket="/var/run/docker.sock"
# The Docker programs of the virtual machine (or CI runner), lent to the test runner container.
docker_program="/usr/bin/docker"
docker_plugins="/usr/libexec/docker/cli-plugins"
# Only these are copied into the container. A symbolic link is copied as a link, so it cannot
# bring in a file from elsewhere on your computer.
project_paths=(.dockerignore Dockerfile compose.yaml compose.smoke-test.yaml backend frontend scripts)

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
    "$test_runner_image" \
    sh -c "$print_visibility" sh "$home_folder_in_container")

  if [ "$home_folder_visibility" != "hidden" ]; then
    echo "The test virtual machine can see $HOME. Create it again with --mount none (README.md)." >&2
    exit 1
  fi
}

if ! command -v docker >/dev/null 2>&1; then
  echo "The docker command is missing. Install Docker Desktop, or add docker to PATH." >&2
  exit 1
fi
if docker context inspect "$test_vm_context" >/dev/null 2>&1; then
  docker_for_tests=(docker --context "$test_vm_context")
  runs_in_test_vm=true
elif [ "${GITHUB_ACTIONS:-}" = "true" ] && [ "$(uname -s)" = "Linux" ]; then
  # GitHub's runners are Linux. The system is checked so that the variable alone can never
  # hand the host's Docker to the tests on a Mac.
  docker_for_tests=(docker)
  runs_in_test_vm=false
else
  echo "The test virtual machine is missing (Docker context $test_vm_context). README.md says how to create it." >&2
  exit 1
fi
if ! "${docker_for_tests[@]}" info >/dev/null 2>&1; then
  echo "The tests' Docker does not answer." >&2
  if [ "$runs_in_test_vm" = true ]; then
    echo "Start the test virtual machine: colima start tests" >&2
  fi
  exit 1
fi
if [ "$runs_in_test_vm" = true ]; then
  stop_if_test_vm_sees_home_folder
fi

# The test runner works as a normal user, who needs the socket's group to use Docker.
socket_group=$("${docker_for_tests[@]}" run --rm --user node \
  --volume "$docker_socket:$docker_socket" \
  "$test_runner_image" stat --format=%g "$docker_socket")

# Left out of the copy: files that may hold secrets, and the build results and installed
# packages, which the containers make for themselves.
left_out=(--exclude='.env*' --exclude='*.pem' --exclude='*.key' --exclude=backend/target
  --exclude=frontend/node_modules --exclude=frontend/dist)
# COPYFILE_DISABLE and --no-xattrs keep macOS metadata out of the copy. The tar that unpacks
# it would warn about each piece.
unpack_and_test='mkdir "$HOME/project" && tar -xf - -C "$HOME/project" \
  && exec bash "$HOME/project/scripts/test-in-vm.sh"'
COPYFILE_DISABLE=1 tar --no-xattrs "${left_out[@]}" -cf - "${project_paths[@]}" |
  "${docker_for_tests[@]}" run --rm --interactive --init \
    --user node \
    --group-add "$socket_group" \
    --volume "$docker_socket:$docker_socket" \
    --volume "$docker_program:/usr/local/bin/docker:ro" \
    --volume "$docker_plugins:/usr/local/libexec/docker/cli-plugins:ro" \
    --env PLAN_SCHEME_TEST_RUNNER=true \
    "$test_runner_image" \
    bash -c "$unpack_and_test"
