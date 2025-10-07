# Recommendation Engine Migration Plan: Python to Next.js

## Executive Summary

After extensive analysis of both the Python implementation (`recommendation_v2_optimized.py`) and the current Next.js implementation, significant gaps have been identified. The Python version includes critical optimizations, proper scoring algorithms, and sophisticated data processing that are **not properly implemented** in the current TypeScript version.

---

## Key Differences Identified

### 1. **Scoring Algorithm Discrepancies** ⚠️ **CRITICAL**

**Python Implementation (Correct):**
- Uses **weighted component scoring** with configurable constants from `scoring.py`:
  - Academic: 40% (GPA Requirement: 50pts, Test Scores: 20pts, Major Match: 20pts, Course Rigor: 10pts)
  - Preferences: 30% (Location: 50pts, Campus Size: 30pts, Campus Setting: 10pts, School Type: 10pts)
  - Activities: 30% (Athletics: 50pts, Extracurriculars: 50pts)
- Classification based on **score thresholds**: Safety (≥80), Target (50-79), Reach (<50)
- Also considers **perfect match** (all 7 criteria met)

**Current TypeScript (INCORRECT):**
- Uses simplified **0.5/0.3/0.2 weights** instead of 0.4/0.3/0.3
- Classification based on **test score percentiles** (SAT/ACT ranges) rather than weighted scores
- **Missing the proper scoring constant system**
- Different academic score calculation logic

### 2. **Vectorized Operations Missing**

**Python:** Uses pandas vectorized operations for batch processing
**TypeScript:** Uses `.map()` loops - less performant for large datasets

### 3. **Classification Logic Completely Different** ⚠️ **CRITICAL**

**Python:**
```python
perfect_match = all 7 criteria matched (major, campus_size, campus_setting, location, athletics, extracurricular, school_type)
safety_schools = score >= 80
target_schools = 50 <= score < 80
reach_schools = score < 50
```

**TypeScript:**
```typescript
Safety = studentSAT >= university.sat_perc75
Target = sat_perc25 <= studentSAT < sat_perc75
Reach = studentSAT < sat_perc25
```

### 4. **Input Validation & Error Handling**

**Python:**
- Comprehensive `AcademicProfile.validate()` with test score validation
- GPA scale normalization (4.0, 5.0, 10.0, 100.0 scales)
- ACT-to-SAT conversion with concordance tables
- Warnings for unusual patterns (low SAT + high GPA)

**TypeScript:**
- Minimal validation (just clamping values)
- No GPA scale handling

---

## Implementation Plan

### **Phase 1: Create Scoring Constants** ✅ COMPLETED
**File:** `src/constants/scoring.ts`

Create TypeScript equivalents of Python scoring constants.

### **Phase 2: Fix Scoring Logic** ✅ COMPLETED
**File:** `src/lib/services/recommendation-scorer.ts`

Update scoring to match Python implementation:
- Component-based academic scoring
- Proper preference weights
- Score-threshold based classification (not percentile-based)
- Perfect match detection

### **Phase 3: Input Validation & Normalization**
**Files:**
- `src/lib/validators/academic-profile-validator.ts` (new)
- `src/lib/services/recommendation-engine.ts` (update)

Implement comprehensive validation:
- GPA scale normalization
- Test score validation
- ACT-to-SAT concordance
- Unusual pattern warnings

### **Phase 4: Data Sanitization**
**File:** `src/lib/utils/data-sanitization.ts` (new)

Create JSON sanitization utilities for UUIDs and edge cases.

### **Phase 5: Enhanced AI Enrichment**
**File:** `src/lib/services/recommendation-enricher.ts`

Improve batching logic to match Python implementation.

### **Phase 6: Performance Optimizations**
**File:** `src/lib/services/recommendation-engine.ts`

Add detailed metrics and optimize filtering.

### **Phase 7: Error Handling & Status Management**
**Files:** Route handler + engine

Comprehensive error statuses and proper QStash handling.

### **Phase 8: Integration & Testing**

Test with various scenarios and verify consistency with Python.

---

## Risk Assessment

### **High Risk (Must Fix):**
1. ⚠️ **Scoring algorithm differences** - Produces different recommendations
2. ⚠️ **Classification logic differences** - Wrong university categories
3. ⚠️ **Missing validation** - Could accept invalid data

### **Medium Risk:**
1. UUID serialization issues
2. Performance with large datasets
3. AI enrichment batching efficiency

### **Low Risk:**
1. Performance metrics tracking
2. Cache implementation
3. Memory optimization

---

## Progress Tracking

- [x] Phase 1: Scoring Constants ✅ COMPLETED
  - Created `src/constants/scoring.ts` with all Python constants
  - Added ClassificationType and ZoneType enums
  - Added helper function for zone determination

- [x] Phase 2: Scoring Logic Fix ✅ COMPLETED
  - Rewrote `src/lib/services/recommendation-scorer.ts` to match Python exactly
  - Component-based scoring (not differential)
  - Score-threshold classification (not percentile-based)
  - Perfect match detection (all 7 criteria)
  - Proper sorting in selectTopRecommendations()
  - Added school_type_match to UniversityMatch type
  - Updated university repository SQL query to include school_type_match

- [x] Phase 3: Input Validation ✅ COMPLETED
  - Created `src/lib/validators/academic-profile-validator.ts`
  - Comprehensive GPA scale normalization (4.0, 5.0, 10.0, 100.0 → 4.0)
  - SAT/ACT validation with range checks (SAT: 400-1600, ACT: 1-36)
  - ACT-to-SAT concordance table conversion
  - Unusual pattern detection (low SAT + high GPA warnings)
  - NaN/Infinity/null handling
  - Conflicting score discrepancy detection
  - Integrated validator into recommendation engine

- [x] Phase 4: Data Sanitization ✅ COMPLETED
  - Created `src/lib/utils/data-sanitization.ts`
  - Recursive JSON sanitization (handles UUIDs, NaN, Infinity, undefined)
  - UUID-to-string conversion utilities
  - Database row sanitization helpers
  - Problematic value detection for debugging
  - Safe JSON stringify wrapper
  - Integrated sanitization into persistence layer

- [x] Phase 5: AI Enrichment Enhancement ✅ COMPLETED
  - Enhanced `src/lib/services/recommendation-enricher.ts`
  - Intelligent batching by (classification, major_match, location_match)
  - Dynamic batch size configuration from constants (default: 3)
  - Intelligent delay calculation: `max(MIN_DELAY, batch_size * DELAY_PER_UNI)`
  - Better error handling with fallback to empty enrichment
  - Improved logging for batch processing visibility
  - Added school_type_match to enrichment data
  - Refactored prompts into separate builder methods

- [ ] Phase 6: Performance
- [ ] Phase 7: Error Handling
- [ ] Phase 8: Testing

---

## Success Criteria

- [ ] Scoring produces same results as Python (within 5% variance)
- [ ] Classification matches Python logic exactly
- [ ] All input validation edge cases handled
- [ ] UUID serialization issues resolved
- [ ] Performance metrics comparable to Python
- [ ] Error handling prevents QStash retries on expected failures
- [ ] AI enrichment batching optimized
