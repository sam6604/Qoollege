# Recommendation Engine - All Versions Compared

## Quick Reference: Which Version to Implement?

| Version | Data Requirements | Implementation Time | Classification Method | Best For |
|---------|-------------------|---------------------|----------------------|----------|
| **V1 (Current)** | Existing validated data | ✅ **Already shipped** | None - ranked by fit only | Baseline |
| **V2 Lite** ⭐ | Acceptance rate only | **3-5 days** | Acceptance rate tiers | **Fastest path to classification** |
| **V2 Pragmatic** | Acceptance rate + avg GPA/SAT | 1-2 weeks | Academic index + acceptance | More precise classification |
| **V2 Original Draft** | 25th/75th percentiles + embeddings | 2-3 months | Percentile comparison + semantic | Most accurate (when data ready) |
| **V3 (Future)** | V2 + program embeddings | V2 + 5-7 weeks | V2 + vector similarity | Discovery & semantic matching |

---

## Detailed Feature Comparison

### Classification System

| Feature | V1 (Current) | V2 Lite | V2 Pragmatic | V2 Original Draft | V3 |
|---------|-------------|---------|--------------|-------------------|-----|
| **Safe/Target/Reach** | ❌ None | ✅ Acceptance tiers | ✅ Academic + acceptance | ✅ Percentile-based | ✅ Inherits V2 |
| **Classification Basis** | N/A | Acceptance rate | Acceptance + academic index | Percentile bands | Inherits V2 |
| **Academic Comparison** | ❌ | ❌ | ✅ Student vs. avg | ✅ Student vs. 25th/75th | ✅ |
| **Hyper-Selective Override** | N/A | ✅ < 10% = REACH | ✅ < 15% = REACH | ✅ ≤ 15% = REACH | ✅ |
| **Precision** | N/A | Good | Better | Best | Best |

### Data Dependencies

| Data Point | V1 | V2 Lite | V2 Pragmatic | V2 Draft | V3 |
|------------|-----|---------|--------------|----------|-----|
| **Acceptance Rate** | ✅ | ✅ **Primary** | ✅ Primary | ✅ Secondary | ✅ |
| **University Avg GPA/SAT** | ❌ | ❌ | ✅ **Required** | ✅ Required | ✅ |
| **25th/75th Percentiles** | ❌ | ❌ | ❌ | ✅ **Required** | ✅ |
| **Program Embeddings** | ❌ | ❌ | ❌ | ✅ Required | ✅ **Required** |
| **Existing Fit Scoring** | ✅ | ✅ | ✅ | ❌ (replaced) | ✅ |

### Improvement Guidance

| Feature | V1 | V2 Lite | V2 Pragmatic | V2 Draft | V3 |
|---------|-----|---------|--------------|----------|-----|
| **Actionable Advice** | ❌ | ✅ AI-generated | ✅ Calculated deltas | ✅ Calculated deltas | ✅ |
| **GPA Target** | ❌ | ❌ (AI suggests) | ✅ Specific delta | ✅ Percentile target | ✅ |
| **SAT/ACT Target** | ❌ | ❌ (AI suggests) | ✅ Specific delta | ✅ Percentile target | ✅ |
| **Competitive Context** | ❌ | ✅ AI-generated | ✅ AI + calculated | ✅ AI + calculated | ✅ |
| **General vs. Specific** | N/A | General advice | Specific numbers | Specific numbers | Specific |

### AI Enrichment

| Feature | V1 | V2 Lite | V2 Pragmatic | V2 Draft | V3 |
|---------|-----|---------|--------------|----------|-----|
| **Personalized Reasons** | ✅ Basic | ✅ **Enhanced** | ✅ Enhanced | ✅ Enhanced | ✅ Enhanced |
| **Improvement Suggestions** | ❌ | ✅ **Critical** | ✅ Supplementary | ✅ Supplementary | ✅ |
| **Competitive Context** | ❌ | ✅ **Critical** | ✅ Nice-to-have | ✅ Nice-to-have | ✅ |
| **Fit Highlights** | ❌ | ✅ **New** | ✅ New | ✅ New | ✅ |
| **Importance** | Low | **High** (compensates for data) | Medium | Medium | Medium |

### Program Matching

| Feature | V1 | V2 Lite | V2 Pragmatic | V2 Draft | V3 |
|---------|-----|---------|--------------|----------|-----|
| **CIP Code Matching** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Semantic Similarity** | ❌ | ❌ | ❌ | ✅ Cosine similarity | ✅ **Vector search** |
| **Related Programs** | ❌ | ❌ | ❌ | ❌ | ✅ **New feature** |
| **Cross-Disciplinary** | ❌ | ❌ | ❌ | ❌ | ✅ **New feature** |
| **Hidden Gem Discovery** | ❌ | ❌ | ❌ | ❌ | ✅ **New feature** |

### Technical Complexity

| Aspect | V1 | V2 Lite | V2 Pragmatic | V2 Draft | V3 |
|--------|-----|---------|--------------|----------|-----|
| **New Files** | 0 | 2 files | 3 files | 5+ files | 8+ files |
| **Lines of Code** | 0 | ~280 lines | ~450 lines | ~1,200 lines | ~2,000 lines |
| **Database Changes** | None | None | None | New tables | Add vector column |
| **External Dependencies** | None | Gemini API | Gemini API | Gemini + embeddings | Gemini + pgvector |
| **Infrastructure** | None | None | None | Embedding pipeline | Vector DB + pipeline |

---

## Classification Logic Comparison

### Safe School Definition

| Version | Definition | Example |
|---------|-----------|---------|
| **V2 Lite** | Acceptance > 75% | Arizona State (88%), Oregon State (82%) |
| **V2 Pragmatic** | Acceptance > 50% AND student 0.15+ above avg | UC Riverside (66%) if student GPA 3.8 vs. avg 3.5 |
| **V2 Draft** | Student > 75th percentile AND acceptance > 30% | UC Davis if student exceeds 75th percentile GPA/SAT |

### Target School Definition

| Version | Definition | Example |
|---------|-----------|---------|
| **V2 Lite** | Acceptance 25-50% | UW Madison (49%), BU (18%) |
| **V2 Pragmatic** | Acceptance 30-50% AND student near avg (±0.15) | UCSD (24%) if student GPA ~3.7 vs. avg 3.7 |
| **V2 Draft** | Student within 25th-75th percentile AND acceptance > 15% | UCLA if student between 25th-75th GPA/SAT |

### Reach School Definition

| Version | Definition | Example |
|---------|-----------|---------|
| **V2 Lite** | Acceptance < 25% | Harvard (3.6%), MIT (3.9%), UCLA (11%) |
| **V2 Pragmatic** | Acceptance < 30% OR student 0.10+ below avg | Stanford (3.7%) OR UCSD if student GPA 3.4 vs. avg 3.7 |
| **V2 Draft** | Student < 25th percentile OR acceptance ≤ 15% | Stanford OR any school where student < 25th percentile |

---

## Student Experience Comparison

### Example: Student with GPA 3.6, SAT 1300, CS Major

#### V1 (Current)
```
1. Stanford (92% fit)
2. UC Berkeley (89% fit)
3. UCLA (87% fit)
4. UCSD (85% fit)
5. UC Irvine (83% fit)
6. UC Santa Barbara (81% fit)

No classification, no guidance on chances
```

#### V2 Lite
```
🟢 SAFE SCHOOLS
1. UC Irvine (83% fit)
   - 29% acceptance rate
   - AI: "Strong CS program. Your profile is competitive. 
     Consider strengthening your coding portfolio with personal projects."

2. UC Santa Barbara (81% fit)
   - 37% acceptance rate
   - AI: "Excellent fit for your interests. Focus on essays 
     demonstrating your passion for CS and problem-solving."

🟡 TARGET SCHOOLS
3. UCSD (85% fit)
   - 24% acceptance rate
   - AI: "Competitive target with renowned CS department. 
     Your academics are solid—strengthen with research experience."

4. UCLA (87% fit)
   - 11% acceptance rate
   - AI: "Highly selective. Your fit is excellent, but admission 
     is competitive. Focus on unique experiences and leadership."

🔴 REACH SCHOOLS
5. UC Berkeley (89% fit)
   - 11% acceptance rate
   - AI: "Elite CS program, reach for most. Your fit is strong—
     demonstrate exceptional technical skills and innovation."

6. Stanford (92% fit)
   - 3.7% acceptance rate
   - AI: "Reach for all applicants. Perfect fit, but extremely 
     selective. Show unique perspective and impact in CS."
```

#### V2 Pragmatic (If we had avg data)
```
🟢 SAFE SCHOOLS
1. UC Irvine (83% fit)
   - Your GPA (3.6) vs. avg (3.5): +0.1 ✅
   - Your SAT (1300) vs. avg (1250): +50 ✅
   - 29% acceptance rate
   - Guidance: "You're above average. Maintain current performance."

🟡 TARGET SCHOOLS
3. UCSD (85% fit)
   - Your GPA (3.6) vs. avg (3.7): -0.1 ⚠️
   - Your SAT (1300) vs. avg (1380): -80 ⚠️
   - 24% acceptance rate
   - Guidance: "Raise GPA by 0.2 or SAT by 130 to be competitive."

🔴 REACH SCHOOLS
6. Stanford (92% fit)
   - Your GPA (3.6) vs. avg (3.95): -0.35 🔴
   - Your SAT (1300) vs. avg (1520): -220 🔴
   - 3.7% acceptance rate
   - Guidance: "Significant gap. Focus on exceptional achievements."
```

#### V3 (Future - With Semantic Matching)
```
Same as V2, but with enhanced program discovery:

🎓 Computer Science & Related Programs

Exact Matches:
  - B.S. Computer Science (UCSD)
  - B.A. Computer Science (UCLA)

You Might Also Like (90%+ similarity):
  ✨ B.S. Data Science (UC Irvine)
  ✨ B.S. Machine Learning Systems (Stanford)
  ✨ B.S. Artificial Intelligence (UC Berkeley)
  
Related (80-90% similarity):
  🔗 B.S. Computational Mathematics (UCSD)
  🔗 B.S. Cognitive Science with CS Focus (UCSD)
```

---

## Decision Matrix: Which Version Should You Implement?

### Choose V2 Lite If:
- ✅ You need classification **NOW** (3-5 days)
- ✅ University academic data is **not validated**
- ✅ You're okay with acceptance-rate-based classification
- ✅ You want to rely on AI for competitive context
- ✅ **You want to move fast and iterate**

### Choose V2 Pragmatic If:
- ✅ University avg GPA/SAT **are validated**
- ✅ You want more precise classification (1-2 weeks)
- ✅ You want calculated academic targets
- ✅ Students want specific improvement numbers
- ⚠️ Requires data validation first

### Choose V2 Original Draft If:
- ✅ 25th/75th percentiles **are validated**
- ✅ You can build embedding pipeline (2-3 months)
- ✅ You want most accurate classification
- ✅ You want semantic program matching
- ⚠️ Long-term project, high complexity

### Plan for V3 If:
- ✅ V2 is shipped and stable
- ✅ You want to improve program discovery
- ✅ You can invest 5-7 weeks in vector search
- ✅ Students want cross-disciplinary suggestions
- ⚠️ Requires pgvector and embedding pipeline

---

## Recommended Path: Progressive Enhancement

```
┌─────────────────┐
│   Current V1    │
│   (Baseline)    │
└────────┬────────┘
         │
         ↓ **SHIP NOW** (3-5 days)
┌─────────────────────────────┐
│   V2 Lite ⭐                │
│   - Acceptance-rate tiers   │
│   - AI enrichment (critical)│
│   - 2-2-2 balanced          │
│   - Fast to ship            │
└────────┬────────────────────┘
         │
         │ Collect user feedback
         │ Validate university data
         │
         ↓ **WHEN READY** (future)
┌─────────────────────────────┐
│   V2.5 (Optional)           │
│   - Add avg GPA/SAT logic   │
│   - More precise tiers      │
│   - Calculated deltas       │
└────────┬────────────────────┘
         │
         │ Build embedding pipeline
         │
         ↓ **ENHANCE** (5-7 weeks later)
┌─────────────────────────────┐
│   V3                        │
│   - Vector program matching │
│   - Related programs        │
│   - Discovery features      │
└─────────────────────────────┘
```

---

## Final Recommendation

### 🚀 Ship V2 Lite Immediately

**Why?**
1. **Fastest value delivery** - Classification in 3-5 days
2. **Data-conservative** - Uses only validated acceptance rates
3. **AI compensates** - Enricher provides context where data lacks
4. **Low risk** - No data dependencies or infrastructure changes
5. **Iterate quickly** - Can enhance when better data available

**Then:**
- Collect user feedback on classifications
- Validate university academic data
- Plan V3 semantic features

### Timeline Summary

| Milestone | Time | Dependencies |
|-----------|------|--------------|
| **V2 Lite** | 3-5 days | None (ship now) |
| **User Testing** | 1-2 weeks | V2 Lite shipped |
| **V2.5 (Optional)** | 1-2 weeks | Validated avg data |
| **V3 Planning** | 2 weeks | V2 stable |
| **V3 Implementation** | 5-7 weeks | Embedding pipeline |

---

## Conclusion

**V2 Lite is the pragmatic choice** that delivers Safe/Target/Reach classification using only validated data (acceptance rate), enhanced by AI to provide the context and guidance students need.

**V3 will add semantic intelligence** for program discovery, but should wait until V2 is stable and validated.

**Start with V2 Lite. Ship fast. Iterate based on real user feedback.** 🚀

