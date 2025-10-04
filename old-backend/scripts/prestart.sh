#! /usr/bin/env bash

set -e
set -x

# Let the DB start
python app/backend_pre_start.py

# Run migrations
alembic upgrade head

# Let the University DB start
python app/uni_pre_start.py

# Create initial data in DB
python app/initial_data.py
