# Validate and Fill - Command Reference

## Overview
The `validate_and_fill.py` script intelligently identifies missing test data for unpublished universities and uses AI to either fill gaps or create documented exceptions.

## Prerequisites
- Add `GEMINI_API_KEY=your_api_key_here` to your `.env` file for AI functionality
- Without API key, the script will run in analysis-only mode

## Basic Commands

### Process All Unpublished Universities
```bash
python validate_and_fill.py --all-unpublished
```

### Process with Limit
```bash
python validate_and_fill.py --all-unpublished --limit 50
```

### Process Specific State
```bash
python validate_and_fill.py --state CA
python validate_and_fill.py --state TX --limit 25
```

### Process Single University
```bash
python validate_and_fill.py --university-id "0a882f18-de73-58ff-ac22-3ab1d49d701d"
```

## Safe Testing Commands

### Dry Run (No Database Changes)
```bash
# Test with 5 universities without saving changes
python validate_and_fill.py --all-unpublished --limit 5 --dry-run

# Test specific state in dry run
python validate_and_fill.py --state FL --limit 10 --dry-run

# Test single university in dry run
python validate_and_fill.py --university-id "uuid-here" --dry-run
```

## Environment & Debugging

### Specify Database Environment
```bash
python validate_and_fill.py --all-unpublished --env local
python validate_and_fill.py --all-unpublished --env development
python validate_and_fill.py --all-unpublished --env uat
python validate_and_fill.py --all-unpublished --env production
```

### Enable Debug Logging
```bash
python validate_and_fill.py --all-unpublished --limit 10 --debug
```

## Combined Options

### Production-like Run
```bash
python validate_and_fill.py --all-unpublished --env uat --limit 100
```

### Safe Testing with Full Logging
```bash
python validate_and_fill.py --state CA --limit 5 --dry-run --debug
```

### Large Batch Processing
```bash
python validate_and_fill.py --all-unpublished --limit 500 --env production
```

## Expected Output

### Console Output
```
Universities analyzed: 150
Universities ready for processing: 89
Universities processed: 67
Test data filled: 134
Exceptions created: 45
Universities published: 67

AI Statistics:
  API calls made: 89
  Cache hits: 23

Processing time: 1247.3 seconds
```

### University Status Messages
```bash
📊 University Name (STATE)
   Pricing Type: CREDIT_BASED
   Programs Validity: 94.2%
   SAT Optional: false
   Missing Test Fields: sat_min, cgpa_min

🔍 Searching for test requirements...
✅ AI analysis complete
📝 Setting sat_min = 1100
📋 Creating exception: cgpa_min_exception = not_published
✅ PUBLISHED: University Name
```

### Skip Reasons
```bash
⏭️  Skipping: Pricing type is UNKNOWN (must be determined first)
⏭️  Skipping: Programs validity 82.4% < 90%
⏭️  Skipping: No missing test data to fill
⏭️  Skipping: All missing fields already have exceptions
⏭️  AI not available - skipping data fetch
```

## Command Help
```bash
python validate_and_fill.py --help
```

## Notes
- Use `--dry-run` for testing - no database changes will be made
- Use `--debug` to see detailed AI interaction logs
- Cache files are stored in `ai_cache/` directory
- Script continues processing other universities if one fails
- Universities with UNKNOWN pricing type are skipped