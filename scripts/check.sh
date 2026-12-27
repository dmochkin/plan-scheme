#!/bin/bash
# The project's tests and lint, in one command. The pre-commit hook runs this before
# every commit, and agents run it before handing work to the reviewer.
#
# It passes only while there is no code. Once backend/ or frontend/ exists it fails on
# purpose until the real tests and lint are added here, so no code is committed untested.

set -euo pipefail

if [ ! -d backend ] && [ ! -d frontend ]; then
  echo "No code yet: nothing to test."
  exit 0
fi
echo "Code found, but scripts/check.sh has no tests set up yet." >&2
exit 1
