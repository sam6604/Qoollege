# Database Migration Tool

A PostgreSQL database migration tool that safely copies data between different environments while ensuring schema compatibility through Alembic version checking.

## Features

- **Environment-based Configuration**: Supports multiple environments (local, development, UAT, production)
- **Schema Validation**: Mandatory Alembic version checking ensures source and target databases have matching schemas
- **UUID-based Deduplication**: Uses UUID `id` columns to prevent duplicate data transfers
- **Batch Processing**: Configurable batch sizes for efficient large data transfers
- **Table Filtering**: Specify which tables to migrate via environment configuration
- **Dry Run Support**: Test migrations without making actual changes
- **Generic Table Support**: Works with any PostgreSQL table structure

## Setup

1. **Install Dependencies**
   ```bash
   cd migration
   pip install -r requirements.txt
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env with your database credentials
   ```

3. **Environment Configuration**
   
   The tool uses the same configuration format as the QNA Loader:
   
   ```env
   # Default Database Configuration
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=localpassword123
   POSTGRES_SERVER=localhost
   POSTGRES_PORT=5432
   POSTGRES_DB=qoollege
   
   # Environment-specific overrides
   POSTGRES_USER_DEVELOPMENT=postgres
   POSTGRES_PASSWORD_DEVELOPMENT=devpassword123
   POSTGRES_SERVER_DEVELOPMENT=dev-db.example.com
   POSTGRES_PORT_DEVELOPMENT=5432
   POSTGRES_DB_DEVELOPMENT=qoollege_dev
   
   # Tables to migrate (comma-separated)
   MIGRATION_TABLES=users,courses,enrollments,assignments,submissions
   ```

## Usage

### Basic Migration
```bash
python migrate.py --source uat --target local
python migrate.py --source uat --target development
python migrate.py --source uat --target production 
```

### Dry Run (Test Only)
```bash
python migrate.py --source uat --target local --dry-run
```

### Available Environments
- `local`
- `development` 
- `uat`
- `production`

## How It Works

1. **Schema Validation**: Compares Alembic versions between source and target databases
2. **Table Discovery**: Uses configured tables from `MIGRATION_TABLES` or discovers all tables
3. **Column Verification**: Ensures source and target tables have matching columns
4. **Data Deduplication**: 
   - For tables with UUID `id` columns: Checks existing IDs in target and only transfers new records
   - For other tables: Uses primary keys to identify existing records
5. **Batch Transfer**: Transfers data in configurable batch sizes for optimal performance

## Configuration Options

| Variable | Description | Default |
|----------|-------------|---------|
| `BATCH_SIZE` | Number of records per batch | 1000 |
| `LOG_LEVEL` | Logging level | INFO |
| `MIGRATION_THREADS` | Number of threads (future use) | 4 |
| `MIGRATION_TABLES` | Comma-separated table names | All tables |

## Safety Features

- **Mandatory Alembic Check**: Migration stops if schema versions don't match
- **Column Validation**: Ensures table structures are identical
- **Duplicate Prevention**: Uses UUID/primary key checking to avoid data duplication
- **Transaction Safety**: Uses PostgreSQL transactions for data integrity
- **Dry Run Mode**: Test migrations without making changes

## Error Handling

The tool will stop execution and exit with error code 1 if:
- Alembic versions don't match between databases
- Source and target environments are the same
- Required tables don't exist in either database
- Table columns don't match between source and target
- Database connection failures occur
- Required environment variables are missing

## Logging

All operations are logged with timestamps and severity levels. Check the console output for:
- Migration progress
- Record counts
- Error messages
- Batch completion status

## Example Output

```
2024-01-15 10:30:00 - migrate - INFO - Starting migration from development to local
2024-01-15 10:30:01 - migrate - INFO - Checking alembic migration versions...
2024-01-15 10:30:01 - migrate - INFO - Source alembic version: abc123def456
2024-01-15 10:30:01 - migrate - INFO - Target alembic version: abc123def456
2024-01-15 10:30:01 - migrate - INFO - Alembic versions match
2024-01-15 10:30:01 - migrate - INFO - Tables to migrate: users, courses, enrollments
2024-01-15 10:30:01 - migrate - INFO - Processing table: users
2024-01-15 10:30:02 - migrate - INFO - Found 150 existing records in target table users
2024-01-15 10:30:02 - migrate - INFO - Found 25 new records to migrate for table users
2024-01-15 10:30:02 - migrate - INFO - Inserted batch 1 (25 records) into users
2024-01-15 10:30:02 - migrate - INFO - Successfully migrated 25 records to users
2024-01-15 10:30:03 - migrate - INFO - Migration completed successfully
```