# AI-Powered University Data Completion System

This system uses Gemini AI with Google Search to automatically identify and fill missing essential data for unpublished universities, enabling them to meet publication criteria.

## Features

- **Intelligent Gap Analysis**: Identifies missing required fields for university publication
- **AI-Powered Data Collection**: Uses Gemini AI with web search to find missing information
- **Exception Handling**: Stores exceptions in `universities_extra_data` when data isn't publicly available
- **Program Validation**: Applies 90% validity threshold for program completeness
- **Pricing System Detection**: Identifies annual fees vs per-credit pricing systems
- **Smart Validation**: Accepts either data values or documented exceptions for publishing
- **Comprehensive Logging**: Detailed progress tracking and statistics

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Configure environment:
   - Copy `.env` and update database credentials
   - Add your `GEMINI_API_KEY` 

## Usage

### Basic usage (processes all unpublished universities):
```bash
python ai_data_completion.py
```

### Specify environment:
```bash
python ai_data_completion.py --env local
python ai_data_completion.py --env development
python ai_data_completion.py --env uat
python ai_data_completion.py --env production
```

### Limit processing and dry run:
```bash
python ai_data_completion.py --limit 10 --dry-run
```

### Enable debug logging:
```bash
python ai_data_completion.py --debug
```

### Combine options:
```bash
python ai_data_completion.py --env uat --limit 50 --debug
```

## How It Works

### 1. University Analysis
The system analyzes each unpublished university for:
- **Missing Academic Data**: SAT min, ACT min, CGPA min
- **Program Completeness**: Validates against 90% threshold from validator.py
- **Pricing Rules**: Checks if pricing information exists

### 2. AI Data Collection
Uses **two-step Gemini process** (following ai_data_collector.py pattern):

**Step 1 - Raw Data Collection**:
- Gemini with Google Search tools collects comprehensive text data
- Searches university websites for admission requirements
- Returns detailed findings in text format

**Step 2 - Structured Processing**:
- Gemini processes raw text data into structured JSON
- Extracts specific values (SAT/ACT scores, GPA requirements)  
- Determines data availability status for each field

### 3. Exception Handling
When data isn't publicly available, the system:
- Creates entries in `universities_extra_data` table
- Stores exceptions like `sat_min_exception = "not_published"`
- Allows universities to publish with documented exceptions

### 4. Program Completion
For universities below 90% program validity:
- Searches for missing program credits
- Updates program records with found data
- Programs without credits aren't eligible for exceptions

### 5. Pricing System Analysis
For universities without pricing rules:
- Analyzes if university uses annual fees system
- Stores system type in `universities_extra_data`
- Leaves university unpublished if annual fees detected

### 6. Validation & Publishing
Final validation requires:
- Each required field has either **data** OR **exception**
- Programs meet 90% validity threshold
- Either pricing rules exist OR annual fees exception documented
- Assigns to default admin user upon publishing

## Database Schema Integration

### Universities Extra Data Storage
```sql
INSERT INTO universities_extra_data (university_id, key, value) VALUES
('uuid', 'sat_min_exception', 'not_published'),
('uuid', 'pricing_system_type', 'annual_fees'),
('uuid', 'annual_fees_amount', '25000');
```

### Validation Logic
A university is eligible for publishing if:
```python
# For each required field (sat_min, act_min, cgpa_min):
has_value = field_value is not None and field_value != 0
has_exception = extra_data_exists(f"{field}_exception")
field_valid = has_value or has_exception

# Programs validity
program_validity = valid_programs / total_programs >= 0.90

# Pricing 
has_pricing_rules = pricing_rules_count > 0
has_pricing_exception = extra_data_exists("pricing_system_type")
pricing_valid = has_pricing_rules or has_pricing_exception

# Final validation
ready_to_publish = all_fields_valid and program_validity and pricing_valid
```

## Required Fields

Based on validator.py requirements:
- `sat_min`: Minimum SAT score (number, non-zero)
- `act_min`: Minimum ACT score (number, non-zero)
- `cgpa_min`: Minimum CGPA (number, non-zero)

## Program Validation

Uses same criteria as validator.py:
- `title`: Non-empty string
- `level`: Non-zero number
- `credits`: Non-zero number

## Output

The system provides:
- Real-time progress logging
- Comprehensive statistics summary
- Error reporting and retry logic
- Database update confirmation

## Example Output

```
===============================================================
AI DATA COMPLETION SUMMARY
===============================================================
Total time: 1847.3 seconds
Universities analyzed: 125
Universities completed: 78
Universities published: 65
Missing data fields filled: 187
Exceptions created: 42
Programs updated: 234
===============================================================
```

## Error Handling

- **API Failures**: Automatic retry with exponential backoff
- **Database Errors**: Transaction rollback and detailed logging
- **Validation Failures**: Continues processing other universities
- **Configuration Issues**: Early validation and clear error messages

## Integration with Existing Systems

- **Compatible with validator.py**: Uses same validation thresholds
- **Uses existing models**: Leverages University and UniversityExtraData models
- **Follows test_policies pattern**: Similar folder structure and configuration
- **Maintains data integrity**: Proper foreign key relationships and constraints