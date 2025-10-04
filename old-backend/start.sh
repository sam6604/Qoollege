#!/bin/sh
set -e

echo "Running Backend Pre-Start"
python app/backend_pre_start.py

echo "Running Alembic Upgrade"
# Try to upgrade to heads (multiple heads), fallback to single head if it fails
alembic upgrade heads || alembic upgrade head || echo "Alembic upgrade failed, continuing anyway"

echo "Running Initial Data"
python app/initial_data.py

echo "Running University Pre-Start"
python app/uni_pre_start.py || echo "University pre-start failed, continuing anyway"

echo "Starting Backend"
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload