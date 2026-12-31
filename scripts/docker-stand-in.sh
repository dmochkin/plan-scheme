#!/bin/bash
# Takes the place of docker in scripts/guard-tests.mjs: it records each call and gives the
# answers that scripts/check.sh asks for, so that no real container is started.

echo "$*" >>"$STAND_IN_CALLS"

case "$*" in
  "context inspect "*) exit "${STAND_IN_CONTEXT_STATUS:-0}" ;;
  info | *" info") exit "${STAND_IN_INFO_STATUS:-0}" ;;
  *"if [ -e "*) echo "${STAND_IN_HOME_VISIBILITY:-hidden}" ;;
  *" stat --format=%g "*) echo 999 ;;
  # The run of the test steps, which reads the copy of the project from its input.
  *"tar -xf -"*)
    cat >"$STAND_IN_COPY"
    exit "${STAND_IN_TEST_STATUS:-0}"
    ;;
esac
