# QNA Loader - Separated ETL Pipelines

A clean, separated ETL pipeline system for processing SAT PDF files into structured questions in the database.

## Architecture

The system is split into three independent pipelines:

1. **Extract Pipeline** - Environment agnostic PDF extraction
2. **Transform Pipeline** - Environment agnostic markdown to JSON conversion  
3. **Load Pipeline** - Environment specific database loading

## Setup

### 1. Environment Configuration

Copy the example environment file and configure your settings:

```bash
cd backend/scripts/qnaloader
cp .env.example .env
```

Edit `.env` with your actual values:

```bash
# Required
GEMINI_API_KEY=your_actual_api_key

# Database settings (customize per environment)
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_password
POSTGRES_SERVER=localhost
POSTGRES_PORT=5432
POSTGRES_DB=qoollege

# Optional: Environment-specific overrides
POSTGRES_DB_LOCAL=qoollege_local
POSTGRES_DB_DEVELOPMENT=qoollege_dev
POSTGRES_DB_UAT=qoollege_uat  
POSTGRES_DB_PRODUCTION=qoollege_prod
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Prepare PDF Files

Place your test PDF files in the appropriate test-type directories:

```
files/
├── raw/
│   ├── sat/       # SAT PDF files go here
│   ├── act/       # ACT PDF files go here
│   └── psat/      # PSAT PDF files go here  
├── processed/     # Generated output (don't edit)
└── logs/          # Pipeline logs (don't edit)
```

## Usage

python run_pipeline.py --test-type sat --limit-pdfs 2 --env local
python run_pipeline.py --test-type sat --limit-pdfs 2 --env development
python run_pipeline.py --test-type sat --limit-pdfs 2 --env uat
python run_pipeline.py --test-type sat --limit-pdfs 2 --env production

### Run All Pipelines (Recommended)

```bash
# Process SAT files for development environment (default: 4 workers)
python run_pipeline.py --test-type sat --env development

# Process ACT files for production with 8 parallel workers
python run_pipeline.py --test-type act --env production --max-workers 8

# Process PSAT files for UAT with 2 parallel workers
python run_pipeline.py --test-type psat --env uat --max-workers 2
```

### Run Individual Pipelines

```bash
# Extract only SAT files (environment agnostic) with parallel processing
python run_pipeline.py --test-type sat --extract --max-workers 6

# Transform only ACT files (environment agnostic) with parallel processing
python run_pipeline.py --test-type act --transform --max-workers 4

# Load only PSAT files to specific environment (no parallel processing for load)
python run_pipeline.py --test-type psat --load --env uat
```

### Testing with Limits

```bash
# Process only 1 SAT PDF and 2 pages for testing with 4 parallel workers
python run_pipeline.py --test-type sat --env development --limit-pdfs 1 --limit-pages 2 --max-workers 4

# Process only ACT files with page limit and 2 parallel workers
python run_pipeline.py --test-type act --env local --limit-pages 5 --max-workers 2
```

### Parallel Processing Options

```bash
# Run with default parallel processing (4 workers)
python run_pipeline.py --test-type sat --extract --transform

# Customize worker count for better performance
python run_pipeline.py --test-type sat --extract --transform --max-workers 8

# Conservative processing (2 workers) for resource-limited systems
python run_pipeline.py --test-type sat --extract --transform --max-workers 2

# High-performance processing (12 workers) for powerful systems
python run_pipeline.py --test-type sat --extract --transform --max-workers 12
```

## Pipeline Details

### Extract Pipeline (Parallel Processing)
- **Input:** PDF files in `files/raw/{test_type}/`
- **Process:** Split PDFs → Extract questions via Gemini API (parallel page processing)
- **Parallel:** Pages within each PDF are processed concurrently
- **Workers:** Configurable with `--max-workers` (default: 4)
- **Output:** Markdown files per question in `files/processed/{test_type}/{hash}/pages/page_XXX/`
- **Logs:** `logs/extract_logs_{test_type}.json`

### Transform Pipeline (Parallel Processing)
- **Input:** Markdown files from extract pipeline
- **Process:** Convert markdown → structured JSON via Gemini API (parallel question processing)
- **Parallel:** Questions within each page are processed concurrently
- **Workers:** Configurable with `--max-workers` (default: 4)
- **Output:** Validated JSON files per question
- **Logs:** `logs/transform_logs_{test_type}.json`

### Load Pipeline
- **Input:** JSON files from transform pipeline  
- **Process:** Insert questions into environment-specific database with correct test type
- **Output:** Database records
- **Logs:** `logs/load_logs_{test_type}_{environment}.json` (separate per test type and environment)

## Directory Structure

```
qnaloader/
├── config.py                 # Environment configuration
├── pipeline_logger.py        # Logging utility
├── extract_pipeline.py       # PDF extraction pipeline
├── transform_pipeline.py     # Markdown to JSON pipeline  
├── load_pipeline.py          # Database loading pipeline
├── run_pipeline.py           # Orchestrator script
├── .env.example              # Environment template
├── .env                      # Your actual config (create from example)
├── requirements.txt          # Python dependencies
├── README.md                 # This file
├── files/
│   ├── raw/                  # Input PDF files organized by test type
│   │   ├── sat/              # SAT PDF files
│   │   ├── act/              # ACT PDF files  
│   │   └── psat/             # PSAT PDF files
│   └── processed/            # Generated content organized by test type
│       ├── sat/              # SAT processed files
│       │   └── {pdf_hash}/
│       │       └── pages/
│       │           └── page_XXX/
│       │               ├── page.pdf
│       │               ├── metadata.json
│       │               ├── extraction_metadata.json
│       │               ├── question_001.md
│       │               ├── question_001.json
│       │               ├── transform_metadata.json
│       │               └── load_metadata_{env}.json
│       ├── act/              # ACT processed files (same structure)
│       └── psat/             # PSAT processed files (same structure)
└── logs/
    ├── extract_logs_sat.json
    ├── extract_logs_act.json
    ├── extract_logs_psat.json
    ├── transform_logs_sat.json
    ├── transform_logs_act.json
    ├── transform_logs_psat.json
    ├── load_logs_sat_local.json
    ├── load_logs_sat_development.json
    ├── load_logs_sat_uat.json
    ├── load_logs_sat_production.json
    ├── load_logs_act_local.json
    ├── load_logs_act_development.json
    ├── load_logs_act_uat.json
    └── load_logs_act_production.json
```

## Benefits

✅ **Clean Separation** - Each pipeline has single responsibility  
✅ **Test Type Isolation** - SAT, ACT, and PSAT files processed separately
✅ **Environment Isolation** - Extract/transform once, load to multiple environments  
✅ **Simple Logging** - Focused logs per pipeline + test type + environment  
✅ **Resumable** - Each pipeline can restart from where it left off  
✅ **Independent Configuration** - Uses its own .env file  
✅ **Easy Testing** - Run individual pipelines or use limits
✅ **Parallel Processing** - Process pages and questions concurrently for faster performance
✅ **Configurable Concurrency** - Adjust worker count based on system capabilities
✅ **Thread-Safe Operations** - Proper synchronization for concurrent processing  

## Environment Variables Priority

The system checks environment-specific variables first, then falls back to generic ones:

1. `POSTGRES_DB_PRODUCTION` (highest priority for production)
2. `POSTGRES_DB` (fallback)

This allows you to define common settings and override only what's different per environment.

## Performance Tuning

### Worker Configuration Guidelines

**System Resources:**
- **CPU Cores:** Start with 1 worker per CPU core, adjust based on performance
- **Memory:** Each worker uses ~200-500MB during processing
- **API Limits:** Consider Gemini API rate limits when setting high worker counts

**Recommended Settings:**
```bash
# Development/Testing (conserve resources)
--max-workers 2

# Standard Processing (balanced performance)
--max-workers 4  # Default

# High-Performance Systems (8+ cores, 16GB+ RAM)
--max-workers 8

# Server/Production Environment (powerful hardware)
--max-workers 12
```

**Performance Considerations:**
- **Too few workers:** Underutilizes system resources
- **Too many workers:** May cause API throttling or memory issues
- **Sweet spot:** Usually 4-8 workers for most systems

**Monitoring Performance:**
- Watch progress bars for processing speed
- Monitor system resource usage (CPU, memory)
- Check logs for API errors or timeouts

## Troubleshooting

### Check Pipeline Status
```bash
# View extract logs for specific test type
cat logs/extract_logs_sat.json
cat logs/extract_logs_act.json

# View transform logs for specific test type
cat logs/transform_logs_sat.json
cat logs/transform_logs_psat.json

# View load logs for specific test type and environment
cat logs/load_logs_sat_development.json
cat logs/load_logs_act_production.json
```

### Re-run Failed Pipeline
Each pipeline can be re-run independently. They automatically skip already-processed items.

### Reset Processing
To start fresh, delete the relevant metadata files or the entire `files/processed/` directory.