#!/bin/bash
# The test steps. scripts/check.sh runs this on a copy of the project, in a container in the
# test virtual machine (on CI, on the runner). The "docker" here controls that machine only.
# Run directly on a developer's computer it would control Docker Desktop, so it stops there.

set -euo pipefail

if [ "${PLAN_SCHEME_TEST_RUNNER:-}" != "true" ] || [ ! -f /.dockerenv ]; then
  echo "Run scripts/check.sh instead. This script only runs in its test container." >&2
  exit 1
fi

cd "$(dirname "$0")/.."

maven_cache_volume="plan-scheme-maven-cache"
docker_socket="/var/run/docker.sock"

# The id of this container. It is part of every name below, so that two runs at once do not
# take each other's images or containers.
run_id=$(hostname)
page_checks_image="plan-scheme-page-checks:$run_id"
java_checks_image="plan-scheme-java-checks:$run_id"
# The page's check image also runs the smoke test, so that no further image is needed.
smoke_test_client_image="$page_checks_image"

smoke_test_project="plan-scheme-smoke-test-$run_id"
smoke_test_compose=(docker compose --project-name "$smoke_test_project"
  --file compose.yaml --file compose.smoke-test.yaml)
smoke_test_started=false

# Runs however the script ends, so that a failed start also shows its logs and nothing that
# carries this run's names is left behind.
clean_up() {
  local exit_status=$?
  if [ "$smoke_test_started" = true ]; then
    if [ "$exit_status" -ne 0 ]; then
      "${smoke_test_compose[@]}" logs >&2 || echo "The smoke test's logs could not be read." >&2
    fi
    if ! "${smoke_test_compose[@]}" down --rmi local --remove-orphans; then
      echo "The containers of the Compose project $smoke_test_project could not be removed." >&2
      exit_status=1
    fi
  fi
  # --force, because a run that failed early has not built them.
  if ! docker image rm --force "$page_checks_image" "$java_checks_image" >/dev/null; then
    echo "This run's check images could not be removed." >&2
    exit_status=1
  fi
  exit "$exit_status"
}
trap clean_up EXIT

# The images that the Dockerfile builds on, with its ARG values filled in.
base_images() {
  awk '
    function expand(text,    name) {
      for (name in value) gsub("[$][{]" name "[}]", value[name], text)
      return text
    }
    $1 == "ARG" && split($2, arg, "=") == 2 { value[arg[1]] = expand(arg[2]) }
    $1 == "FROM" {
      image = expand($2)
      if (!(image in stage)) print image
      if ($3 == "AS") stage[$4] = 1
    }
  ' Dockerfile
}

echo "Scripts: tests of the guards"
node scripts/guard-tests.mjs

# For an image that is not there yet, "docker build" asks the registry for access from inside this
# container, which has no CA certificates. "docker pull" leaves that to the Docker daemon.
images=$(base_images)
for image in $images; do
  docker image inspect "$image" >/dev/null 2>&1 || docker pull --quiet "$image"
done

echo "Page: code style, TypeScript check and tests"
docker build --quiet --target page-checks --tag "$page_checks_image" .
docker run --rm "$page_checks_image"

echo "Java app: code style and tests"
docker build --quiet --target java-checks --tag "$java_checks_image" .
# compose.yaml is where the database's version is pinned.
postgres_image=$(docker compose --file compose.yaml config --images database)
# The tests run as a normal user, who needs the socket's group to use Docker.
socket_group=$(stat --format=%g "$docker_socket")
# With the host's network the tests reach their Postgres on localhost.
docker run --rm \
  --network host \
  --group-add "$socket_group" \
  --volume "$docker_socket:$docker_socket" \
  --volume "$maven_cache_volume:/home/ubuntu/.m2" \
  --env TESTCONTAINERS_HOST_OVERRIDE=localhost \
  --env POSTGRES_IMAGE="$postgres_image" \
  "$java_checks_image"

echo "Whole app: the built image serves the page and answers /health"
smoke_test_started=true
"${smoke_test_compose[@]}" up --build --detach
# The test runs from a copy in the image, on the network that Compose made for the project.
docker run --rm \
  --network "${smoke_test_project}_default" \
  "$smoke_test_client_image" node smoke-test.mjs
