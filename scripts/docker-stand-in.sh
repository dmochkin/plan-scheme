#!/bin/bash
# Takes the place of docker in scripts/guard-tests.mjs: it records each call and gives the
# answers that scripts/check.sh and scripts/test-in-vm.sh ask for, so that no real container is
# started.

echo "$*" >>"$STAND_IN_CALLS"

case "$*" in
  "context inspect "*) exit "${STAND_IN_CONTEXT_STATUS:-0}" ;;
  info | *" info") exit "${STAND_IN_INFO_STATUS:-0}" ;;
  *"if [ -e "*) echo "${STAND_IN_HOME_VISIBILITY:-hidden}" ;;
  *" stat --format=%g "*) echo 999 ;;
  "image inspect "*) exit "${STAND_IN_IMAGE_INSPECT_STATUS:-0}" ;;
  "build "*) exit "${STAND_IN_BUILD_STATUS:-0}" ;;
  "image rm "*) exit "${STAND_IN_IMAGE_REMOVAL_STATUS:-0}" ;;
  *" down --rmi local --remove-orphans") exit "${STAND_IN_DOWN_STATUS:-0}" ;;
  *" node smoke-test.mjs") exit "${STAND_IN_SMOKE_TEST_STATUS:-0}" ;;
  # The run of the test steps, which reads the copy of the project from its input.
  *"tar -xf -"*)
    cat >"$STAND_IN_COPY"
    exit "${STAND_IN_TEST_STATUS:-0}"
    ;;
esac
