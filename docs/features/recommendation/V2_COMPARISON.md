# Recommendation Engine v2 - Comparison Matrix

## Quick Reference: Original Draft vs. Pragmatic v2

| Feature | Original v2 Draft | Pragmatic v2 (This Proposal) | Rationale |
|---------|-------------------|------------------------------|-----------|
| **Classification Method** | 25th/75th percentile comparison | Acceptance rate + academic index | Percentiles unreliable—acceptance rate proven signal |
| **Academic Comparison** | Student vs. percentile bands | Student vs. university averages | Averages are validated; percentiles are not |
| **Fit Scoring** | New WSM + Cosine Similarity | Keep existing v1 scoring | Existing system works; don't break what's working |
| **Interest Matching** | Pre-computed embeddings + TF-IDF | Existing CIP code + activities matching | Embeddings require new data pipeline (months) |
| **Data Requirements** | New: percentiles, embeddings, vectors | Uses only validated existing data | Fast implementation path |
| **Implementation Time** | 2-3 months | 1-2 weeks | Critical difference for moving fast |
| **Database Changes** | New tables for vectors | None (use existing schema) | Backward compatible |
| **Classification Rules** | 4 complex rules + secondary logic | 4 simple rules + hyper-competitive override | Same complexity, clearer logic |
| **Student Guidance** | Delta from percentiles | Delta from averages | Achieves same goal with available data |
| **Harvard Problem** | `acceptance_rate <= 15%` override | `acceptance_rate < 15%` override | Same solution |
| **Safe School Definition** | Student > 75th percentile + rate > 30% | Student 0.15+ above avg + rate > 50% | More conservative (better UX) |
| **Target School Definition** | 25th ≤ Student ≤ 75th + rate > 15% | Student near average + rate 30-50% | Achieves same tier |
| **Reach School Definition** | Student < 25th OR rate ≤ 15% | Student 0.10+ below avg OR rate < 30% | Achieves same tier |
| **Academic Index** | Percentile-based composite | GPA (60%) + Test (40%) normalized | Standard admissions practice |
| **Fallback Logic** | 2-2-2 with flexible bins | 2-2-2 with flexible bins | Same approach |

---

## Feature-by-Feature Deep Dive

### 1. Classification Algorithm

#### Original Draft Approach
```typescript
// Requires 25th/75th percentile data (unreliable)
if (student_index > school_75th && acceptance_rate > 0.30) {
  return "SAFE";
}
if (student_index >= school_25th && student_index <= school_75th && acceptance_rate > 0.15) {
  return "TARGET";
}
if (student_index < school_25th || acceptance_rate <= 0.15) {
  return "REACH";
}
```

**Problem**: `school_75th` and `school_25th` are not validated in our database.

#### Pragmatic v2 Approach
```typescript
// Uses validated averages + acceptance rate
if (acceptance_rate < 0.15) {
  return "REACH";  // Hyper-competitive override
}

const delta = student_index - university_avg_index;

if (delta > 0.15 && acceptance_rate > 0.50) {
  return "SAFE";
}
if (delta < -0.10 || acceptance_rate < 0.30) {
  return "REACH";
}
return "TARGET";
```

**Solution**: Uses `university_avg_index` (validated) instead of percentiles.

---

### 2. Academic Index Calculation

#### Original Draft Approach
```typescript
// Convert GPA and test to national percentiles, then compare to 25th/75th
student_index = (gpa_percentile + test_percentile) / 2;
school_25th = (gpa_25th_percentile + test_25th_percentile) / 2;
school_75th = (gpa_75th_percentile + test_75th_percentile) / 2;

// Compare: student vs [25th, 75th] range
```

**Problem**: Requires `gpa_25th`, `gpa_75th`, `sat_perc25`, `sat_perc75` (unreliable).

#### Pragmatic v2 Approach
```typescript
// Normalize GPA and test scores to 0-1 scale
gpa_normalized = student_gpa / 4.0;
test_normalized = (sat - 400) / 1200;  // or (act - 1) / 35

// Weighted average (same as original, just normalized differently)
student_index = (gpa_normalized * 0.6) + (test_normalized * 0.4);
university_index = (univ_avg_gpa / 4.0 * 0.6) + ((univ_avg_sat - 400) / 1200 * 0.4);

// Compare: student vs university average
delta = student_index - university_index;
```

**Solution**: Uses validated averages instead of percentiles.

---

### 3. Fit Scoring System

#### Original Draft Approach
```typescript
// NEW multi-criteria scoring system
Fit_Score_Preferences = WSM(preferences, weights);  // Weighted Sum Method
Fit_Score_Interests = CosineSimilarity(student_vector, university_vector);
Total_Fit_Score = (0.6 * Fit_Score_Preferences) + (0.4 * Fit_Score_Interests);
```

**Problem**: 
- Requires pre-computed embeddings for `university_vector`
- Requires sentence-BERT or similar model for `student_vector`
- Major refactor of existing scoring system

#### Pragmatic v2 Approach
```typescript
// KEEP existing v1 scoring (working well)
Total_Fit_Score = (Academic * 0.40) + (Institutional * 0.20) + (Activities * 0.40);

// Academic: GPA + Tests + Major (CIP codes) + Rigor
// Institutional: Location + Size + Setting + Type
// Activities: Athletics + Extracurriculars
```

**Solution**: Don't break what's working. v1 scoring already provides excellent fit matching.

---

### 4. Student Improvement Guidance

#### Original Draft Approach
```typescript
// Calculate delta from 25th/75th percentiles
if (category === "TARGET") {
  gpa_delta = school_75th_gpa - student_gpa;
  sat_delta = school_75th_sat - student_sat;
  message = `To become a 'Safe' applicant, improve GPA by ${gpa_delta} 
             or SAT by ${sat_delta} to reach top 25% of admitted students.`;
}

if (category === "REACH") {
  gpa_delta = school_25th_gpa - student_gpa;
  sat_delta = school_25th_sat - student_sat;
  message = `To become a 'Target' applicant, improve GPA by ${gpa_delta} 
             or SAT by ${sat_delta} to reach 25th percentile.`;
}
```

**Problem**: Requires percentile data.

#### Pragmatic v2 Approach
```typescript
// Calculate delta from averages (+ buffer)
if (category === "TARGET") {
  target_gpa = university_avg_gpa + 0.2;  // Average + buffer
  target_sat = university_avg_sat + 100;
  gpa_delta = target_gpa - student_gpa;
  sat_delta = target_sat - student_sat;
  message = `To strengthen application, improve GPA by ${gpa_delta} 
             or SAT by ${sat_delta} to be well above average admitted student.`;
}

if (category === "REACH") {
  target_gpa = university_avg_gpa;  // Just reach average
  target_sat = university_avg_sat;
  gpa_delta = target_gpa - student_gpa;
  sat_delta = target_sat - student_sat;
  message = `To improve chances, improve GPA by ${gpa_delta} 
             or SAT by ${sat_delta} to reach average admitted student level.`;
}
```

**Solution**: Uses averages + buffer. Provides same actionable guidance.

---

### 5. Data Pipeline Requirements

#### Original Draft Requirements
```
┌─────────────────────────────────────────────┐
│  Offline Data Pipeline (New - Build Required) │
├─────────────────────────────────────────────┤
│ 1. Scrape university websites               │
│ 2. Parse course catalogs                    │
│ 3. Extract program descriptions             │
│ 4. Generate TF-IDF vectors                  │
│ 5. Train/load sentence-BERT model           │
│ 6. Compute embeddings for all programs      │
│ 7. Store vectors in database                │
│ 8. Schedule nightly refresh                 │
└─────────────────────────────────────────────┘
         ↓ (2-3 months of work)
┌─────────────────────────────────────────────┐
│     Recommendation Engine (Runtime)         │
├─────────────────────────────────────────────┤
│ 1. Generate student interest vector         │
│ 2. Calculate cosine similarity              │
│ 3. Combine with WSM preferences             │
│ 4. Classify using percentiles               │
│ 5. Select 2-2-2                             │
└─────────────────────────────────────────────┘
```

**Bottleneck**: Requires building entire data pipeline first.

#### Pragmatic v2 Requirements
```
┌─────────────────────────────────────────────┐
│     No Offline Pipeline Required!           │
├─────────────────────────────────────────────┤
│ ✅ All data already in database              │
│ ✅ CIP codes for programs (validated)        │
│ ✅ Acceptance rates (validated)              │
│ ✅ Average GPAs/test scores (validated)      │
└─────────────────────────────────────────────┘
         ↓ (immediate)
┌─────────────────────────────────────────────┐
│     Recommendation Engine (Runtime)         │
├─────────────────────────────────────────────┤
│ 1. Use existing v1 fit scoring              │
│ 2. Calculate academic indices               │
│ 3. Classify using averages + acceptance     │
│ 4. Select 2-2-2                             │
│ 5. Generate improvement guidance            │
└─────────────────────────────────────────────┘
```

**Advantage**: Start coding immediately. No infrastructure dependencies.

---

## Side-by-Side Example: Same Student, Both Approaches

### Student Profile
```json
{
  "gpa": 3.6,
  "sat": 1300,
  "majors": ["Computer Science"],
  "preferences": {
    "states": ["CA", "NY"],
    "campus_size": "medium",
    "school_type": "private"
  }
}
```

### University: UCLA

| Data Point | Value in DB |
|------------|-------------|
| Acceptance Rate | 11.0% |
| Avg GPA | 3.9 |
| Avg SAT | 1440 |
| 25th Percentile GPA | **NULL** (unreliable) |
| 75th Percentile GPA | **NULL** (unreliable) |
| 25th Percentile SAT | **NULL** (unreliable) |
| 75th Percentile SAT | **NULL** (unreliable) |

#### Original Draft Classification
```
❌ Cannot classify UCLA - percentile data missing
   - Fallback to acceptance rate only: 11% → REACH
   - Cannot calculate delta guidance (no percentile target)
```

#### Pragmatic v2 Classification
```
✅ Can classify UCLA using validated data
   
Classification Logic:
1. Acceptance rate (11%) < 15% → REACH (hyper-competitive override)
2. Student index: (3.6/4.0 * 0.6) + ((1300-400)/1200 * 0.4) = 0.84
3. University index: (3.9/4.0 * 0.6) + ((1440-400)/1200 * 0.4) = 0.93
4. Delta: 0.84 - 0.93 = -0.09 (student below average)
5. Confirmation: REACH

Improvement Guidance:
"UCLA is a reach school with a highly selective 11.0% acceptance rate 
and average admitted GPA of 3.90. To improve chances, you would need 
to raise your GPA by 0.30 points or improve your SAT by 140 points 
to reach the average admitted student level. Even with strong academics, 
admission is competitive—focus on exceptional essays and demonstrating fit."
```

**Winner**: Pragmatic v2 provides **full functionality** despite missing percentile data.

---

### University: Arizona State

| Data Point | Value in DB |
|------------|-------------|
| Acceptance Rate | 88.0% |
| Avg GPA | 3.5 |
| Avg SAT | 1220 |

#### Original Draft Classification
```
❌ Cannot classify - percentile data missing
   - Fallback to acceptance rate only: 88% → SAFE
   - Cannot verify with GPA comparison
   - Cannot calculate specific guidance
```

#### Pragmatic v2 Classification
```
✅ Can classify using validated data

Classification Logic:
1. Acceptance rate (88%) > 50% → Potential SAFE
2. Student index: 0.84 (from above)
3. University index: (3.5/4.0 * 0.6) + ((1220-400)/1200 * 0.4) = 0.80
4. Delta: 0.84 - 0.80 = +0.04 (student slightly above average)
5. Does NOT meet SAFE threshold (delta > 0.15) → TARGET

Improvement Guidance:
"Arizona State is a target school where your academic profile is 
competitive. The average admitted student has a GPA of 3.50 and SAT 
of 1220. Your academics are competitive—focus on strengthening your 
extracurriculars, essays, and demonstrating fit."
```

**Winner**: Pragmatic v2 provides **nuanced classification** instead of oversimplified fallback.

---

## What We Gain vs. What We Lose

### ✅ What Pragmatic v2 Gains

1. **Immediate Implementation** - 1-2 weeks vs. 2-3 months
2. **Data Reliability** - Uses only validated fields
3. **Backward Compatibility** - No schema changes
4. **Production Ready** - No dependency on unbuilt pipelines
5. **Clear Logic** - Simpler to debug and tune
6. **Graceful Degradation** - Works even with partial data

### ⚠️ What Pragmatic v2 Trades Off

1. **Precision** - Averages less precise than percentile ranges
   - **Mitigation**: Acceptance rate provides strong signal
   
2. **Semantic Matching** - No cosine similarity for "interest fit"
   - **Mitigation**: CIP code matching + activities already capture interests
   
3. **Percentile Guidance** - Can't say "reach 75th percentile"
   - **Mitigation**: Can say "reach average + buffer" (same actionability)

4. **Advanced NLP** - No embeddings for program descriptions
   - **Mitigation**: Can add later when pipeline is built

---

## Migration Path: Original Draft → Pragmatic v2 → Enhanced v3

```
┌──────────────────────────┐
│   Current v1 (Baseline)  │
│  - Fit scoring only      │
│  - Top 6 by score        │
│  - No classification     │
└───────────┬──────────────┘
            │
            ↓ (1-2 weeks)
┌──────────────────────────┐
│   Pragmatic v2 (SHIP IT) │ ← This Proposal
│  - Fit scoring (keep v1) │
│  - Safe/Target/Reach     │
│  - Acceptance rate logic │
│  - Average-based deltas  │
│  - 2-2-2 distribution    │
└───────────┬──────────────┘
            │
            ↓ (When percentile data validated - 2-3 months)
┌──────────────────────────┐
│   Enhanced v2.5          │
│  - Add percentile logic  │
│  - Refine classification │
│  - More precise guidance │
└───────────┬──────────────┘
            │
            ↓ (When data pipeline ready - 6+ months)
┌──────────────────────────┐
│   Full v3 (Future)       │
│  - Add embeddings        │
│  - Semantic matching     │
│  - ML classification     │
│  - Collaborative filter  │
└──────────────────────────┘
```

**Philosophy**: Ship pragmatic v2 now, enhance incrementally when data allows.

---

## Conclusion: Why Pragmatic v2 is the Right Choice

### Original Draft Vision
- ✅ Theoretically more precise
- ✅ Uses cutting-edge NLP techniques
- ❌ Requires 2-3 months of data pipeline work
- ❌ Blocked by unvalidated percentile data
- ❌ High risk of delays and scope creep

### Pragmatic v2 Reality
- ✅ Ships in 1-2 weeks
- ✅ Uses validated data only
- ✅ Provides 80% of value immediately
- ✅ Low risk, incremental improvement
- ✅ Can enhance later when ready

**Recommendation**: **Ship pragmatic v2**, collect user feedback, validate assumptions, then enhance with advanced features when data infrastructure is ready.

---

## Final Comparison: Key Metrics

| Metric | Original v2 Draft | Pragmatic v2 | Winner |
|--------|-------------------|--------------|--------|
| **Time to Ship** | 2-3 months | 1-2 weeks | Pragmatic v2 ✅ |
| **Data Reliability** | Blocked by percentiles | Uses validated data | Pragmatic v2 ✅ |
| **Code Changes** | 1,500+ lines | 500 lines | Pragmatic v2 ✅ |
| **Database Changes** | New tables required | None | Pragmatic v2 ✅ |
| **Classification Accuracy** | High (if data available) | Good (with available data) | Draft (slight edge) |
| **Interest Matching** | Semantic similarity | CIP + activities | Draft (slight edge) |
| **User Value** | High (when complete) | High (available now) | Pragmatic v2 ✅ |
| **Risk Level** | High (many dependencies) | Low (uses existing) | Pragmatic v2 ✅ |
| **Maintenance** | Complex (ML pipeline) | Simple (rule-based) | Pragmatic v2 ✅ |
| **Scalability** | Excellent | Excellent | Tie ✅ |

**Overall Winner**: **Pragmatic v2** (8-1-1)

The original draft has slightly better theoretical accuracy, but pragmatic v2 delivers **real value to users today** instead of perfect value in 3 months.

