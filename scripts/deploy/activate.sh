#!/usr/bin/env bash
# Runs on the server (the Deploy workflow sends it over SSH): switches to a
# release that CI has already uploaded and restarts the app.
set -euo pipefail

sha=${1:?usage: activate.sh <commit sha>}
root=${DTS_ROOT:-/srv/dts}
release=$root/releases/$sha

if [ ! -d "$release" ]; then
  echo "Release $sha is not on the server yet. Wait for the CI run of this commit to finish."
  exit 1
fi

ln -sfn "$release" "$root/current"
sudo systemctl restart dts

for _ in $(seq 30); do
  if curl -fsS -o /dev/null --max-time 2 http://127.0.0.1:3000/login 2>/dev/null; then
    echo "Live: $sha"
    exit 0
  fi
  sleep 1
done
echo "The app did not answer within 30 s. On the server: journalctl -u dts -n 100"
exit 1
