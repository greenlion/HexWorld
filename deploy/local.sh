set -eu
export PGPASSWORD="$(cat /run/secrets/db-password)"
if [ -z "$(psql -XAtqc "SELECT to_regclass('hexearth.lidar_source')")" ]; then
    python3 backend/lidar.py --download --import-db
fi
exec python3 backend/terrain.py serve --port 8126
