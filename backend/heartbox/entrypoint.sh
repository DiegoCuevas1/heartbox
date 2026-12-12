#!/bin/sh
set -e

# Apply pending migrations on startup.
python manage.py migrate --noinput

exec "$@"
