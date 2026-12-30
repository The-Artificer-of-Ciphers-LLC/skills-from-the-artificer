#!/usr/bin/env bash
# Proves the viability guard's client check judges the help text, however long it is.
HERE="$(cd "$(dirname "$0")" && pwd)"
fail=0
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/home/.config/gsd-test"
printf '[[benches]]\nname = "plex2"\n' >"$T/home/.config/gsd-test/config.toml"
printf '#!/bin/sh\nexit 0\n' >"$T/bin/docker"
printf '#!/bin/sh\ncat "%s"\n' "$T/help" >"$T/bin/gsd-test"
chmod +x "$T/bin/docker" "$T/bin/gsd-test"
export GSD_CORE_SCOPE_ANY=1

H="1111111111111111111111111111111111111111"
CMD="nohup gsd-test --base next --head $H --bench plex2"
payload="$(jq -n --arg c "$CMD" '{tool_name:"Bash",tool_input:{command:$c}}')"

# More than 200 KB: longer than any pipe buffer.
filler() { awk 'BEGIN { for (i = 0; i < 4000; i++) printf "  filler line %05d ..................................................\n", i }'; }

run() { out="$(printf '%s' "$payload" | HOME="$T/home" PATH="$T/bin:$PATH" bash "$HERE/gsd-test-viability-guard.sh" 2>&1)"; rc=$?; }
allow() {
  run
  if [ $rc -ne 0 ] || [ -n "$out" ]; then echo "FAIL $1: rc=$rc out=$out"; fail=1; fi
}
deny_legacy() {
  run
  case "$rc:$out" in
    0:*'"deny"'*legacy*) ;;
    *) echo "FAIL $1: rc=$rc out=$out"; fail=1;;
  esac
}

{ echo "  -head string"; echo "  -bench string"; filler; } >"$T/help"
allow "long help with both flags"

printf '  -head string\n  -bench string\n' >"$T/help"
allow "short help with both flags"

filler >"$T/help"
deny_legacy "long help without either flag"

printf '  -head string\n' >"$T/help"
deny_legacy "help with -head only"

[ $fail -eq 0 ] && echo "gsd-test-viability-guard: all passed"
exit $fail
