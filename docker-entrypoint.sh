#!/bin/sh
# Hosts such as Fly.io mount the data volume owned by root. Fix ownership of /data, then drop to the
# unprivileged "node" user before starting the server, so the app itself never runs as root.
set -e
if [ "$(id -u)" = "0" ]; then
  chown -R node:node /data
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi
exec "$@"
