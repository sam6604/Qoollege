# Recommendation Engine v2 - Pragmatic Proposal

## Executive Summary

This proposal outlines a pragmatic v2 recommendation engine that maintains Qoollege's "fit-first" philosophy while introducing **Safe/Target/Reach classification** and **actionable improvement guidance**. Unlike the original v2 draft, this version uses **only validated data currently available** in our system, enabling rapid implementation without waiting for new data pipelines.

### Key Changes from v1

1. **Maintains existing fit scoring** (Academic 40%, Institutional 20%, Activities 40%)
2. **Adds Safe/Target/Reach classification** using acceptance rate + academic competitiveness
3. **Provides actionable delta calculations** for student improvement
4. **Returns 2-2-2 distribution** (2 Safe, 2 Target, 2 Reach schools)
5. **Backward compatible** with existing database schema

---

## Part 1: Available Data Foundation

### 1.1 Student Profile Data

From `src/types/preferences.ts` and database:

```typescript
Student_Profile {
  // Academic (from education table)
  gpa_unweighted: number,          // 0.0-4.0 scale
  sat_score: number | null,        // 400-1600
  act_score: number | null,        // 1-36
  
  // Major interests (from preferences.academics)
  majors: string[],                // Array of CIP codes
  
  // Institutional preferences (from preferences.geography)
  states: string[],                // Empty = all states
  campus_size: string,             // "small" | "medium" | "large" | ""
  campus_setting: string,          // "urban" | "suburban" | "rural" | ""
  school_type: string,             // "public" | "private" | ""
  
  // Academic rigor (from preferences)
  is_rigor: boolean,               // Values AP/IB/Honors courses
  
  // Activities (from user_interest table)
  extracurriculars: string[],      // Interest names
  athletics: CollegiateSport[],    // {gender, div[], sport}
}
```

### 1.2 University Profile Data

From `src/db/schema.ts` - universities table:

```typescript
University_Profile {
  // Basic info
  id: uuid,
  name: string,
  state: string,
  region: string,
  ownership: string,               // "Public" | "Private"
  website: string,
  
  // Admission statistics (VALIDATED DATA ONLY)
  admission_rate: number,          // 0.0-1.0 (e.g., 0.156 = 15.6%)
  graduation_rate: number,         // 0.0-1.0
  
  // Academic requirements (AVERAGES ONLY - percentiles unreliable)
  cgpa_avg: number,                // Average admitted GPA
  sat_avg: number,                 // Average admitted SAT
  act_avg: number,                 // Average admitted ACT
  sat_optional: boolean,           // Test-optional policy
  is_rigor: boolean,               // Values rigorous coursework
  
  // Campus characteristics
  school_size: number,             // Total enrollment
  campus_setting: string,          // "Urban" | "Suburban" | "Rural"
  
  // Related data (via joins)
  programs: Program[],             // {title, cip_code, level}
  athletics: Athletics[],          // {sport, gender, division}
  extracurriculars: Extracurricular[], // {name}
}
```

### 1.3 Data Constraints

**Cannot Use** (unreliable/unvalidated):
- ❌ `sat_perc25`, `sat_perc75` (25th/75th percentiles)
- ❌ `act_perc25`, `act_perc75`
- ❌ `cgpa_perc25`, `cgpa_perc75`

**Can Use** (validated):
- ✅ `admission_rate` (primary classification signal)
- ✅ `cgpa_avg`, `sat_avg`, `act_avg` (average admitted student)
- ✅ All existing fit scoring components

---

## Part 2: Enhanced Fit Scoring (Maintains v1 Logic)

The existing fit scoring system is **retained as-is** from v1. This is the foundation that filters universities by compatibility before classification.

### 2.1 Current Fit Score Components

```typescript
Total_Fit_Score = (Academic × 40%) + (Institutional × 20%) + (Activities × 40%)
```

**Academic Component (40%)**:
- GPA Requirement (50%): Student GPA ≥ University minimum
- Test Scores (20%): Student SAT/ACT ≥ University minimum
- Major Match (20%): University offers programs matching CIP codes
- Course Rigor (10%): Both student and university value rigor

**Institutional Component (20%)**:
- Location (50%): State match (empty = all match)
- Campus Size (30%): Size preference match
- Campus Setting (10%): Urban/Suburban/Rural match
- School Type (10%): Public/Private match

**Activities Component (40%)**:
- Athletics (50%): Offered sports match
- Extracurriculars (50%): Offered activities match

### 2.2 No Changes to Existing Pipeline

The current recommendation pipeline (`src/lib/services/recommendation-engine.ts`) continues to:

1. ✅ Validate academic profile
2. ✅ Build search criteria from preferences
3. ✅ Find matching universities (database query)
4. ✅ Calculate fit scores for all matches
5. ✅ **[NEW]** Classify into Safe/Target/Reach (added step)
6. ✅ **[NEW]** Select top 2 from each bin (modified step)
7. ✅ Batch enrich with programs/athletics/extracurriculars
8. ✅ AI enrich with personalized insights
9. ✅ Persist to database

---

## Part 3: Safe/Target/Reach Classification Logic

This is the **new classification system** that operates on universities that already passed fit scoring.

### 3.1 Classification Algorithm

**Input**: University with `Total_Fit_Score ≥ 0.6` (threshold from v1)

**Primary Signal**: `admission_rate` (acceptance rate)

**Secondary Signal**: Academic competitiveness (student vs. university averages)

#### Classification Rules

```typescript
function classifyUniversity(student: StudentProfile, university: UniversityProfile): Classification {
  const acceptance_rate = university.admission_rate;
  const student_academic_index = calculateAcademicIndex(student);
  const university_academic_index = calculateAcademicIndex(university);
  const competitiveness_delta = student_academic_index - university_academic_index;
  
  // Rule 1: Hyper-competitive override (Harvard problem)
  // Any school with <15% acceptance = REACH for everyone
  if (acceptance_rate < 0.15) {
    return "REACH";
  }
  
  // Rule 2: Safe schools
  // Student is academically well above average AND high acceptance rate
  if (competitiveness_delta > 0.15 && acceptance_rate > 0.50) {
    return "SAFE";
  }
  
  // Rule 3: Reach schools
  // Student is below average OR low acceptance rate
  if (competitiveness_delta < -0.10 || acceptance_rate < 0.30) {
    return "REACH";
  }
  
  // Rule 4: Target schools (default middle ground)
  return "TARGET";
}
```

### 3.2 Academic Index Calculation

Since we don't have 25th/75th percentiles, we create a **normalized academic index** using national percentiles.

```typescript
function calculateAcademicIndex(profile: StudentProfile | UniversityProfile): number {
  // Convert GPA to 0-1 scale
  const gpa_normalized = profile.gpa / 4.0;
  
  // Convert test scores to 0-1 scale using national percentiles
  let test_normalized = 0;
  
  if (profile.sat_score) {
    // SAT: 400-1600 → 0-1 scale
    // Using simplified linear mapping (can use lookup table for accuracy)
    test_normalized = (profile.sat_score - 400) / 1200;
  } else if (profile.act_score) {
    // ACT: 1-36 → 0-1 scale
    test_normalized = (profile.act_score - 1) / 35;
  }
  
  // Weighted average: GPA (60%), Test Scores (40%)
  // If no test score available, use GPA only
  const academic_index = test_normalized > 0 
    ? (gpa_normalized * 0.6) + (test_normalized * 0.4)
    : gpa_normalized;
  
  return academic_index; // Returns 0.0-1.0
}
```

**Example**:
- Student: GPA 3.6, SAT 1300
  - `gpa_normalized = 3.6 / 4.0 = 0.90`
  - `test_normalized = (1300 - 400) / 1200 = 0.75`
  - `academic_index = (0.90 * 0.6) + (0.75 * 0.4) = 0.54 + 0.30 = 0.84`

- University: avg GPA 3.4, avg SAT 1200
  - `gpa_normalized = 3.4 / 4.0 = 0.85`
  - `test_normalized = (1200 - 400) / 1200 = 0.67`
  - `academic_index = (0.85 * 0.6) + (0.67 * 0.4) = 0.51 + 0.27 = 0.78`

- `competitiveness_delta = 0.84 - 0.78 = 0.06`

### 3.3 Edge Case Handling

**Test-Optional Universities**:
- If `university.sat_optional = true` AND student has no test scores
- Use GPA-only comparison for both student and university

**Missing University Averages**:
- If university missing `cgpa_avg` or `sat_avg`/`act_avg`
- Classify based on acceptance rate only:
  - `< 0.30` → REACH
  - `0.30-0.50` → TARGET
  - `> 0.50` → SAFE

**High-Stat Student Problem** ("Harvard is never Safe"):
- Rule 1 handles this: Any school `< 15%` acceptance = automatic REACH
- Covers: Harvard (3.6%), Stanford (3.7%), MIT (3.9%), Yale (4.5%), etc.

---

## Part 4: Actionable Improvement Guidance

One of v2's goals is providing **prescriptive, actionable advice** for students to improve their chances.

### 4.1 Delta Calculation Logic

For each classified university, calculate what the student needs to improve to move up a tier.

```typescript
interface ImprovementGuidance {
  category: "SAFE" | "TARGET" | "REACH";
  rationale: string;
  improvement_needed?: {
    gpa_delta?: number;
    sat_delta?: number;
    act_delta?: number;
    summary: string;
  };
}

function getImprovementGuidance(
  student: StudentProfile,
  university: UniversityProfile,
  category: Classification
): ImprovementGuidance {
  
  if (category === "SAFE") {
    return {
      category: "SAFE",
      rationale: `Your academic profile (GPA: ${student.gpa}, SAT: ${student.sat_score || 'N/A'}) is well above this university's average admitted student profile. This is a safe school for you.`,
    };
  }
  
  if (category === "TARGET") {
    // Calculate delta to become "competitive for admission"
    // Target: reach university's AVERAGE + 0.2 buffer
    const target_gpa = university.cgpa_avg + 0.2;
    const target_sat = university.sat_avg + 100;
    const target_act = university.act_avg + 3;
    
    const gpa_delta = Math.max(0, target_gpa - student.gpa);
    const sat_delta = student.sat_score ? Math.max(0, target_sat - student.sat_score) : null;
    const act_delta = student.act_score ? Math.max(0, target_act - student.act_score) : null;
    
    let summary = "To strengthen your application for this target school, consider ";
    const improvements = [];
    
    if (gpa_delta > 0.1) {
      improvements.push(`raising your GPA by ${gpa_delta.toFixed(2)} points`);
    }
    if (sat_delta && sat_delta > 50) {
      improvements.push(`improving your SAT by ${Math.round(sat_delta)} points`);
    }
    if (act_delta && act_delta > 2) {
      improvements.push(`improving your ACT by ${Math.round(act_delta)} points`);
    }
    
    if (improvements.length === 0) {
      summary = "Your academics are competitive. Focus on strengthening your extracurriculars, essays, and demonstrating fit.";
    } else {
      summary += improvements.join(" or ") + " to be well above the average admitted student.";
    }
    
    return {
      category: "TARGET",
      rationale: `This is a target school where your academic profile is competitive but not guaranteed. The average admitted student has a GPA of ${university.cgpa_avg.toFixed(2)} and SAT of ${university.sat_avg}.`,
      improvement_needed: {
        gpa_delta: gpa_delta > 0.05 ? gpa_delta : undefined,
        sat_delta: sat_delta && sat_delta > 50 ? sat_delta : undefined,
        act_delta: act_delta && act_delta > 2 ? act_delta : undefined,
        summary,
      },
    };
  }
  
  if (category === "REACH") {
    // Calculate delta to become "target level"
    const target_gpa = university.cgpa_avg;
    const target_sat = university.sat_avg;
    const target_act = university.act_avg;
    
    const gpa_delta = Math.max(0, target_gpa - student.gpa);
    const sat_delta = student.sat_score ? Math.max(0, target_sat - student.sat_score) : null;
    const act_delta = student.act_score ? Math.max(0, target_act - student.act_score) : null;
    
    let summary = "To make this reach school more attainable, you would need to ";
    const improvements = [];
    
    if (gpa_delta > 0.1) {
      improvements.push(`raise your GPA by ${gpa_delta.toFixed(2)} points`);
    }
    if (sat_delta && sat_delta > 50) {
      improvements.push(`improve your SAT by ${Math.round(sat_delta)} points`);
    }
    if (act_delta && act_delta > 2) {
      improvements.push(`improve your ACT by ${Math.round(act_delta)} points`);
    }
    
    if (improvements.length > 0) {
      summary += improvements.join(" or ") + " to reach the average admitted student level.";
    } else {
      // Student is academically qualified but acceptance rate is low
      summary = `This school has a highly selective ${(university.admission_rate * 100).toFixed(1)}% acceptance rate. Even with strong academics, admission is competitive. Focus on exceptional essays, unique experiences, and demonstrating fit.`;
    }
    
    return {
      category: "REACH",
      rationale: `This is a reach school with a ${(university.admission_rate * 100).toFixed(1)}% acceptance rate and average admitted GPA of ${university.cgpa_avg.toFixed(2)}.`,
      improvement_needed: {
        gpa_delta: gpa_delta > 0.05 ? gpa_delta : undefined,
        sat_delta: sat_delta && sat_delta > 50 ? sat_delta : undefined,
        act_delta: act_delta && act_delta > 2 ? act_delta : undefined,
        summary,
      },
    };
  }
}
```

### 4.2 Example Outputs

**Safe School**:
```json
{
  "category": "SAFE",
  "rationale": "Your academic profile (GPA: 3.8, SAT: 1400) is well above this university's average admitted student profile. This is a safe school for you."
}
```

**Target School**:
```json
{
  "category": "TARGET",
  "rationale": "This is a target school where your academic profile is competitive but not guaranteed. The average admitted student has a GPA of 3.7 and SAT of 1350.",
  "improvement_needed": {
    "gpa_delta": 0.1,
    "sat_delta": 50,
    "summary": "To strengthen your application for this target school, consider raising your GPA by 0.10 points or improving your SAT by 50 points to be well above the average admitted student."
  }
}
```

**Reach School (Academic Gap)**:
```json
{
  "category": "REACH",
  "rationale": "This is a reach school with a 18.2% acceptance rate and average admitted GPA of 3.9.",
  "improvement_needed": {
    "gpa_delta": 0.3,
    "sat_delta": 150,
    "summary": "To make this reach school more attainable, you would need to raise your GPA by 0.30 points or improve your SAT by 150 points to reach the average admitted student level."
  }
}
```

**Reach School (Hyper-Selective)**:
```json
{
  "category": "REACH",
  "rationale": "This is a reach school with a highly selective 3.6% acceptance rate and average admitted GPA of 3.95.",
  "improvement_needed": {
    "summary": "This school has a highly selective 3.6% acceptance rate. Even with strong academics, admission is competitive. Focus on exceptional essays, unique experiences, and demonstrating fit."
  }
}
```

---

## Part 5: Two-Stage Pipeline with 2-2-2 Distribution

### 5.1 Modified Selection Algorithm

**Stage 1: Fit-First Filter** (unchanged from v1)
- Calculate `Total_Fit_Score` for all matching universities
- Filter: Keep only universities with `Total_Fit_Score ≥ 0.6`
- Result: "Long list" of high-fit universities

**Stage 2: Classification** (NEW)
- For each university in long list, run `classifyUniversity()`
- Separate into three bins: `safe_bin`, `target_bin`, `reach_bin`
- Within each bin, maintain sort by `Total_Fit_Score` (descending)

**Stage 3: 2-2-2 Selection** (NEW)
- Select top 2 from `safe_bin` (highest fit scores)
- Select top 2 from `target_bin` (highest fit scores)
- Select top 2 from `reach_bin` (highest fit scores)
- **Edge case handling**: If a bin has < 2 schools, compensate from other bins
  - Priority: TARGET → REACH → SAFE
  - Example: If only 1 safe school, take 3 targets + 2 reaches

**Stage 4: Enrichment & Persistence** (unchanged from v1)
- Batch fetch programs/athletics/extracurriculars
- AI enrich with personalized insights
- Save to database with classification

### 5.2 Fallback Logic

```typescript
function select2_2_2(
  safe_bin: University[], 
  target_bin: University[], 
  reach_bin: University[]
): University[] {
  
  let selected: University[] = [];
  
  // Try to get 2 from each bin
  const safe_count = Math.min(safe_bin.length, 2);
  const target_count = Math.min(target_bin.length, 2);
  const reach_count = Math.min(reach_bin.length, 2);
  
  selected.push(...safe_bin.slice(0, safe_count));
  selected.push(...target_bin.slice(0, target_count));
  selected.push(...reach_bin.slice(0, reach_count));
  
  // If we have < 6 total, fill from bins with extras
  let deficit = 6 - selected.length;
  
  if (deficit > 0 && target_bin.length > target_count) {
    const extra_targets = target_bin.slice(target_count, target_count + deficit);
    selected.push(...extra_targets);
    deficit -= extra_targets.length;
  }
  
  if (deficit > 0 && reach_bin.length > reach_count) {
    const extra_reaches = reach_bin.slice(reach_count, reach_count + deficit);
    selected.push(...extra_reaches);
    deficit -= extra_reaches.length;
  }
  
  if (deficit > 0 && safe_bin.length > safe_count) {
    const extra_safes = safe_bin.slice(safe_count, safe_count + deficit);
    selected.push(...extra_safes);
  }
  
  return selected; // Will be 6 or fewer
}
```

---

## Part 6: Database Schema Changes

### 6.1 Minimal Changes Required

**No breaking changes**. The existing schema already supports classification:

```typescript
// recommendeduniversity table (existing)
{
  classification: varchar,  // ✅ Already exists (currently legacy)
  zone: varchar,            // ✅ Already exists (currently legacy)
  extraData: jsonb,         // ✅ Can store improvement_guidance
}
```

### 6.2 Enhanced extraData Structure

```typescript
// recommendeduniversity.extraData (enhanced)
{
  // Existing v1 fields (unchanged)
  programs: Program[],
  athletics: Athletics[],
  extracurriculars: Extracurricular[],
  ai_reason: string,
  ai_suggest: string,
  scores: {
    academic_score: number,
    institutional_score: number,
    activities_score: number,
    total_fit_score: number,
  },
  
  // NEW v2 fields
  classification_metadata: {
    student_academic_index: number,
    university_academic_index: number,
    competitiveness_delta: number,
    acceptance_rate: number,
    classification_reason: string, // e.g., "Low acceptance rate override"
  },
  improvement_guidance: {
    gpa_delta?: number,
    sat_delta?: number,
    act_delta?: number,
    summary: string,
  }
}
```

---

## Part 7: Implementation Checklist

### 7.1 Code Changes

**New Files** (to create):
- ✅ `src/lib/services/recommendation-classifier.ts` - Classification logic
- ✅ `src/lib/services/academic-index-calculator.ts` - Academic index calculation
- ✅ `src/lib/services/improvement-guidance-generator.ts` - Delta calculations

**Modified Files**:
- ✅ `src/lib/services/recommendation-engine.ts` - Add classification step + 2-2-2 selection
- ✅ `src/lib/services/recommendation-scorer.ts` - No changes (maintain existing)
- ✅ `src/constants/recommendation.ts` - Add classification thresholds

**UI Changes**:
- ✅ `src/components/dashboard/universities/recom-university-card.tsx` - Show classification badges
- ✅ `src/components/dashboard/universities/universities-list.tsx` - Group by classification

### 7.2 Constants to Add

```typescript
// src/constants/recommendation.ts (additions)

export const CLASSIFICATION_THRESHOLDS = {
  HYPER_COMPETITIVE_RATE: 0.15,        // < 15% = auto REACH
  SAFE_MIN_ACCEPTANCE_RATE: 0.50,      // > 50% for SAFE consideration
  REACH_MAX_ACCEPTANCE_RATE: 0.30,     // < 30% = likely REACH
  SAFE_MIN_COMPETITIVENESS_DELTA: 0.15, // Student must be 0.15+ above average
  REACH_MAX_COMPETITIVENESS_DELTA: -0.10, // Student 0.10+ below average
} as const;

export const IMPROVEMENT_THRESHOLDS = {
  GPA_BUFFER: 0.2,          // Target university avg + 0.2 for TARGET schools
  SAT_BUFFER: 100,          // Target university avg + 100 for TARGET schools
  ACT_BUFFER: 3,            // Target university avg + 3 for TARGET schools
  MIN_GPA_DELTA: 0.05,      // Only show GPA improvement if > 0.05
  MIN_SAT_DELTA: 50,        // Only show SAT improvement if > 50
  MIN_ACT_DELTA: 2,         // Only show ACT improvement if > 2
} as const;

export const ACADEMIC_INDEX_WEIGHTS = {
  GPA_WEIGHT: 0.6,          // 60% weight for GPA
  TEST_WEIGHT: 0.4,         // 40% weight for test scores
} as const;
```

### 7.3 Testing Scenarios

**Test Case 1: Balanced Student**
- Student: GPA 3.5, SAT 1250
- Expected: 2 Safe (>60% acceptance), 2 Target (30-60%), 2 Reach (<30%)

**Test Case 2: High-Stat Student**
- Student: GPA 4.0, SAT 1550
- Expected: 0-1 Safe, 1-2 Target, 4-5 Reach (including Ivy League)
- Verify: Harvard, Stanford, MIT always classified as REACH

**Test Case 3: Student with No Test Scores**
- Student: GPA 3.6, no SAT/ACT
- Expected: GPA-only comparison, test-optional schools preferred

**Test Case 4: Limited Matches**
- Student: Very specific major + narrow geography
- Expected: < 6 results, fallback logic triggers, prioritize TARGET

---

## Part 8: Benefits Over v1

### What v2 Adds

1. ✅ **Transparent Classification**: Users see Safe/Target/Reach for each school
2. ✅ **Actionable Guidance**: Concrete GPA/SAT improvements needed
3. ✅ **Balanced Recommendations**: 2-2-2 ensures diversity across difficulty levels
4. ✅ **No Data Dependencies**: Works with existing validated data only
5. ✅ **Backward Compatible**: Existing v1 scoring and pipeline retained

### What v2 Maintains

1. ✅ **Fit-First Philosophy**: Universities still ranked by match score within bins
2. ✅ **Multi-Criteria Scoring**: Academic, Institutional, Activities still balanced
3. ✅ **Database Schema**: No breaking changes
4. ✅ **Performance**: Classification adds <100ms overhead

---

## Part 9: Future Enhancements (Post-v2)

Once v2 is stable, consider these advanced features:

**Phase 2a: Enhanced Academic Index**
- Use actual SAT/ACT percentile lookup tables (not linear)
- Weight by test section scores (Math vs. Verbal)
- Incorporate weighted GPA if available

**Phase 2b: Dynamic Thresholds**
- Tune classification thresholds based on historical data
- A/B test different competitiveness_delta values
- Machine learning model for classification (train on outcomes)

**Phase 2c: Interest-Based Similarity** (from original v2 draft)
- Pre-compute TF-IDF or embeddings for university programs
- Add "soft match" component to fit score
- Requires: Batch embedding pipeline, vector storage

**Phase 2d: Collaborative Filtering** (long-term)
- "Students like you also considered..."
- Requires: Sufficient user base, user behavior tracking

---

## Conclusion

This v2 proposal provides a **pragmatic, implementable path** to add Safe/Target/Reach classification and actionable guidance to Qoollege's recommendation engine. By using only validated data (acceptance rates + averages) and maintaining the existing fit-first scoring system, we can deliver v2 features **quickly** without waiting for new data pipelines.

**Key Decision**: We trade the precision of 25th/75th percentile-based classification for the **reliability** of working with validated data. The acceptance rate + academic index approach is well-established in college admissions and provides meaningful guidance to students.

**Next Steps**:
1. Review and approve this proposal
2. Implement core classification logic (~2-3 days)
3. Add improvement guidance generator (~1-2 days)
4. Update UI to show classifications (~1-2 days)
5. Test with real student profiles (~2-3 days)
6. Deploy to production

**Total Implementation Time**: ~1-2 weeks (vs. 2-3 months for full v2 draft with data pipelines)

