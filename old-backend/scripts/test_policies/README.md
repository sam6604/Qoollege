# Test Policies Update Script

This script processes university test policies from a CSV file and updates the database accordingly.

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Configure database connection:
   - Copy `.env.example` to `.env` if it doesn't exist
   - Update the database credentials in `.env` for your environment

## Usage

### Basic usage (uses environment from .env):
```bash
python update_test_policies.py
```

### Specify environment:
```bash
python update_test_policies.py --env local
python update_test_policies.py --env development
python update_test_policies.py --env uat
python update_test_policies.py --env production
```

### Dry run (preview changes without saving):
```bash
python update_test_policies.py --dry-run
```

### Enable debug logging:
```bash
python update_test_policies.py --debug
```

### Combine options:
```bash
python update_test_policies.py --env uat --dry-run --debug
```

## What the Script Does

The script reads `app/data/test_optional_colleges.csv` and:

1. **Test-Optional**: Sets `sat_optional = True`
2. **Test-Blind**: 
   - Sets `sat_optional = True`
   - Clears all SAT and ACT score fields
   - Stores "Test-Blind" in the `universities_extra_data` table
3. **Test-Required/Test-Flexible**: Sets `sat_optional = False`

Additional information like validity periods (e.g., "2028", "Permanently") is stored in the `universities_extra_data` table.

## University Matching

The script uses intelligent matching to find universities:
1. Exact name match
2. Normalized name match (handles variations like SUNY/CUNY)
3. Partial match as fallback

## Output

The script provides:
- Detailed logging of all operations
- Summary statistics showing:
  - Total colleges processed
  - Universities matched/not found
  - Breakdown by policy type
  - Any errors encountered
- List of universities not found in the database