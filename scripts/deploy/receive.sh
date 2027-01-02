#!/usr/bin/env bash
# Runs on the server (CI sends it over SSH): unpacks an uploaded build next to
# the running one, which is not touched. Keeps the three newest releases.
set -euo pipefail

sha=${1:?usage: receive.sh <commit sha>}
root=${ETS_ROOT:-/srv/ets}
archive=$root/releases/$sha.tgz

rm -rf "$root/releases/$sha.new"
mkdir -p "$root/releases/$sha.new"
tar -xzf "$archive" -C "$root/releases/$sha.new"
rm "$archive"
touch "$root/releases/$sha.new"
if [ -d "$root/releases/$sha" ]; then
  rm -rf "$root/releases/$sha.new" # a re-run: this commit is already here, maybe live
else
  mv "$root/releases/$sha.new" "$root/releases/$sha"
fi

live=$(readlink "$root/current" || true)
ls -1dt "$root"/releases/*/ | tail -n +4 | while read -r old; do
  if [ "${old%/}" != "$live" ]; then rm -rf "$old"; fi
done
echo "Ready: $sha"
