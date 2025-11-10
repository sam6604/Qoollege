# Recommendation Engine V2 - Executive Summary

## The Challenge

Qoollege's current V1 recommendation engine ranks universities by fit score but lacks:
- ❌ Safe/Target/Reach classification
- ❌ Actionable improvement guidance
- ❌ Competitive context for students

## The Solution: V2 Lite + V3 Roadmap

### V2 Lite (Ship in 3-5 Days)

**What**: Add Safe/Target/Reach classification using **only acceptance rate** + AI enrichment

**Why Acceptance Rate Only?**
- ✅ Most reliable data point we have
- ✅ Proven predictor of admission difficulty
- ✅ No dependency on unvalidated university GPA/SAT data

**How Classification Works:**
```typescript
if (acceptance_rate < 10%)  → REACH (Harvard, MIT, Stanford)
if (acceptance_rate < 25%)  → REACH (UCLA, Northwestern)
if (acceptance_rate < 50%)  → TARGET (UW Madison, BU)
if (acceptance_rate < 75%)  → TARGET/SAFE (depends on fit score)
if (acceptance_rate > 75%)  → SAFE (Arizona State, Oregon State)
```

**The AI Enricher - Critical Component:**

Since we don't have academic comparison data, the AI enricher compensates by providing:

1. **Personalized Reasons** - Why this school matches the student
2. **Improvement Suggestions** - Actionable advice to strengthen application
3. **Competitive Context** - What the acceptance rate means for this student
4. **Fit Highlights** - Why the fit score is high/moderate

**Example AI Enrichment Output:**
```
🔴 REACH: UC San Diego (24% acceptance, 87% fit)

Personalized Reasons:
• Top 15 CS program with AI/robotics focus matching your interests
• Robotics Club and RoboSub competitions align with your passions
• Large CA campus matches your preferences (35K students)

Improvement Suggestions:
Your GPA (3.7) and SAT (1350) are competitive but could be stronger. 
Consider raising your SAT to 1400+ through focused prep. Deepen your 
robotics involvement—compete regionally or start a robotics workshop. 
Strong essays on CS applications to real-world problems will help.

Competitive Context:
UCSD's 24% acceptance rate makes it moderately selective. Your 87% 
fit shows excellent alignment. Your academics are competitive, though 
admission is not guaranteed.
```

### V3 Semantic Program Matching (5-7 Weeks After V2)

**What**: Use vector embeddings to find semantically similar programs beyond CIP codes

**Example:**
```
Student searches: "Artificial Intelligence"

V2 Lite finds (CIP code match):
• B.S. Computer Science - AI Track

V3 also finds (semantic match):
• B.S. Machine Learning Systems (95% similar)
• B.S. Data Science and Analytics (92% similar)
• B.S. Robotics and Autonomous Systems (90% similar)
• B.S. Computational Neuroscience (85% similar)
```

**How It Works:**
1. Pre-compute embeddings for all program titles
2. Store in PostgreSQL with pgvector extension
3. At query time, embed student's major interest
4. Find similar programs using cosine similarity
5. Show "Related Programs" in recommendation card

**Value:**
- Discover programs student wouldn't find via CIP alone
- Show cross-disciplinary options
- Capture emerging fields without formal CIP codes
- Find "hidden gem" programs at universities

---

## Comparison: What Each Version Delivers

| Feature | V1 (Current) | V2 Lite | V3 (Future) |
|---------|--------------|---------|-------------|
| **Fit Scoring** | ✅ 40/20/40 weights | ✅ Same | ✅ Same |
| **Classification** | ❌ None | ✅ Safe/Target/Reach | ✅ Inherits V2 |
| **AI Enrichment** | ✅ Basic reasons | ✅ **Enhanced + critical** | ✅ Enhanced |
| **Program Matching** | ✅ CIP codes only | ✅ CIP codes only | ✅ **Semantic + CIP** |
| **2-2-2 Distribution** | ❌ | ✅ Balanced recommendations | ✅ |
| **Improvement Guidance** | ❌ | ✅ AI-generated advice | ✅ |
| **Related Programs** | ❌ | ❌ | ✅ **Vector similarity** |
| **Implementation Time** | Shipped | **3-5 days** | 5-7 weeks |

---

## Why V2 Lite First, Then V3?

### V2 Lite Benefits
1. **Fast** - Ships in 3-5 days (vs. weeks)
2. **Safe** - Uses only validated data (acceptance rate)
3. **Smart** - AI compensates for missing academic data
4. **Valuable** - Students get classification + guidance immediately

### V3 Benefits (After V2 Stable)
1. **Discovery** - Find programs beyond exact CIP matches
2. **Intelligence** - Semantic understanding of program similarity
3. **Innovation** - Differentiation from competitors
4. **Satisfaction** - Better matches = happier students

### Why Not V3 First?
- ❌ Requires 5-7 weeks for embedding pipeline
- ❌ More complex infrastructure (pgvector, embedding model)
- ❌ Students need classification NOW, not better program discovery
- ✅ V2 delivers 80% of value in 5% of time

---

## Data Requirements

### V2 Lite (Minimal)
```typescript
✅ acceptance_rate        // Primary classification signal
✅ graduation_rate        // Quality indicator
✅ school_size           // Existing fit scoring
✅ state/location        // Existing fit scoring
✅ programs (CIP codes)  // Existing major matching
✅ athletics             // Existing activities scoring
✅ extracurriculars      // Existing activities scoring

❌ cgpa_avg              // NOT REQUIRED
❌ sat_avg / act_avg     // NOT REQUIRED
❌ percentiles           // NOT REQUIRED
```

### V3 (Additional Requirements)
```typescript
✅ All V2 Lite data      // Base requirements
✅ program embeddings    // NEW - vector representations
✅ pgvector extension    // NEW - PostgreSQL extension
✅ embedding model       // NEW - OpenAI or Gemini
```

---

## Implementation Plan

### Phase 1: V2 Lite (Week 1)

**Day 1-2: Core Logic**
- [ ] Create `recommendation-classifier-lite.ts`
  - Acceptance rate tier classification
  - 2-2-2 bin selection logic
- [ ] Update `recommendation-engine.ts`
  - Add classification step after scoring
  - Modify selection to use bins

**Day 3-4: AI Enrichment**
- [ ] Create `recommendation-enricher-v2.ts`
  - Enhanced prompt with student + university context
  - Generate personalized reasons
  - Generate improvement suggestions
  - Generate competitive context
  - Generate fit highlights
- [ ] Update constants
  - Add acceptance rate thresholds
  - Add AI enrichment config

**Day 5: Testing & Polish**
- [ ] Test with various student profiles
- [ ] Verify 2-2-2 distribution
- [ ] Validate AI enrichment quality
- [ ] Update UI to show classification badges
- [ ] Deploy to production

### Phase 2: User Validation (Week 2-3)

- [ ] Collect user feedback on classifications
- [ ] Measure engagement with AI insights
- [ ] A/B test different acceptance rate thresholds
- [ ] Monitor recommendation quality metrics

### Phase 3: V3 Planning (Week 4-5)

- [ ] Audit program titles in database
- [ ] Select embedding model (OpenAI vs. Gemini)
- [ ] Design vector search architecture
- [ ] Plan UI for "Related Programs" feature

### Phase 4: V3 Implementation (Week 6-11)

**Week 6-7: Data Preparation**
- [ ] Clean and normalize program names
- [ ] Generate embeddings for all programs
- [ ] Test embedding quality

**Week 8-9: Infrastructure**
- [ ] Install pgvector extension
- [ ] Create vector index on programs table
- [ ] Implement vector search queries
- [ ] Test query performance

**Week 10-11: Integration & Launch**
- [ ] Integrate vector search with recommendation engine
- [ ] Build "Related Programs" UI component
- [ ] Test similarity thresholds
- [ ] Deploy to production

---

## Success Metrics

### V2 Lite KPIs

| Metric | Target | Measurement |
|--------|--------|-------------|
| Classification accuracy | 90%+ users agree with tier | User survey |
| AI enrichment helpfulness | 4.5/5 rating | In-app feedback |
| Engagement with guidance | 70%+ read improvement tips | Analytics |
| Time to implement | < 1 week | Project timeline |
| 2-2-2 distribution | 95%+ recommendations | Data analysis |

### V3 KPIs

| Metric | Target | Measurement |
|--------|--------|-------------|
| Related program clicks | 30%+ engagement | Analytics |
| Program discovery | 20%+ new programs viewed | Analytics |
| Similarity relevance | 4/5 rating | User feedback |
| Query performance | < 100ms | Performance monitoring |
| Coverage | 90%+ programs have embeddings | Data audit |

---

## Risk Analysis

### V2 Lite Risks (Low)

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Acceptance rate classification too simple | Medium | Low | AI enricher provides nuanced context |
| AI enrichment quality varies | Medium | Medium | Implement prompt testing + fallback |
| Students want specific GPA targets | Low | Low | AI provides general guidance |
| Classification disagrees with expectations | Low | Medium | User feedback loop for tuning |

### V3 Risks (Medium)

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Embedding quality poor for some programs | Medium | Medium | Manual review + retraining |
| Vector search performance slow | Low | High | Proper indexing + caching |
| Similarity threshold needs tuning | High | Low | A/B testing to find optimal |
| pgvector extension issues | Low | High | Test thoroughly in staging |

---

## Budget Estimate

### V2 Lite Costs

| Item | Monthly Cost | Notes |
|------|--------------|-------|
| Gemini API (enrichment) | $20-50 | ~1,000 recommendations/month × 6 schools × $0.002/call |
| Development time | $0 | Internal team (3-5 days) |
| Infrastructure | $0 | No new infrastructure needed |
| **Total Monthly** | **$20-50** | Very low cost |

### V3 Additional Costs

| Item | One-Time Cost | Monthly Cost | Notes |
|------|---------------|--------------|-------|
| Embedding generation | $100-200 | $0 | One-time for all programs |
| pgvector setup | $0 | $0 | Open source |
| Additional storage | $0 | $5-10 | Vector columns in existing DB |
| Embedding API (ongoing) | $0 | $10-20 | For new programs only |
| Development time | $0 | $0 | Internal team (5-7 weeks) |
| **Total** | **$100-200** | **$15-30** | Low incremental cost |

---

## Recommendation

### ✅ Approve V2 Lite for Immediate Implementation

**Rationale:**
1. Delivers classification in 3-5 days with minimal risk
2. Uses only validated data (acceptance rate)
3. AI enricher provides value where data is lacking
4. Low cost ($20-50/month), high value to students
5. Can iterate based on real user feedback

**Action Items:**
1. Review this proposal
2. Approve V2 Lite scope
3. Assign development resources (1 developer, 3-5 days)
4. Begin implementation
5. Plan V3 for post-V2 launch

### 📅 Plan V3 After V2 Stabilizes

**Rationale:**
1. V2 must be stable before adding complexity
2. Collect user feedback on what program discovery features matter most
3. Validate embedding approach with small pilot first
4. Ensure infrastructure can handle vector search at scale

**Action Items (After V2 Launch):**
1. Monitor V2 performance for 2-3 weeks
2. Collect user feedback on program discovery needs
3. Pilot embedding generation on subset of programs
4. Plan V3 implementation timeline

---

## Questions?

### For V2 Lite:
- **Q**: Is acceptance rate alone accurate enough?  
  **A**: Yes—it's the single best predictor of admission difficulty. AI enricher adds necessary context.

- **Q**: What if students want specific GPA targets?  
  **A**: AI provides general guidance. Can add calculated targets in V2.5 when avg data validated.

- **Q**: How do we handle test-optional schools?  
  **A**: Same classification (acceptance rate). AI mentions test-optional policy in context.

### For V3:
- **Q**: Which embedding model should we use?  
  **A**: OpenAI text-embedding-3-small ($0.02/1M tokens) or Gemini (similar pricing). Test both.

- **Q**: How long does embedding generation take?  
  **A**: ~50K-100K programs × 0.1 sec/program = 1.5-3 hours for full database.

- **Q**: What similarity threshold is best?  
  **A**: Start with 0.80. A/B test 0.75-0.85 to find optimal.

---

## Next Steps

1. ✅ **Review** this executive summary
2. ✅ **Read** detailed V2 Lite proposal (`RECOMMENDATION_ENGINE_V2_LITE.md`)
3. ✅ **Approve** V2 Lite implementation
4. 🚀 **Start** development (3-5 days to launch)
5. 📊 **Monitor** V2 performance and user feedback
6. 📅 **Plan** V3 semantic matching (5-7 weeks post-V2)

**Goal**: Ship V2 Lite this week, plan V3 for next quarter.

