# Recommendation Engine Documentation

## 📚 Documentation Index

### Current Implementation
- **[RECOMMENDATION_ENGINE_GUIDE.md](./RECOMMENDATION_ENGINE_GUIDE.md)** - Complete guide to current V1 system
  - Architecture and components
  - Scoring algorithm (40% Academic, 20% Institutional, 40% Activities)
  - Background job processing with QStash
  - Data retrieval and frontend display
  - Testing and troubleshooting

### V2 Proposals

#### ⭐ RECOMMENDED: V2 Lite (Ship in 3-5 Days)
- **[EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md)** - Quick overview of V2 Lite + V3 roadmap
- **[RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md)** - Detailed V2 Lite proposal
  - Classification using **acceptance rate only**
  - AI enricher as critical component for guidance
  - 2-2-2 balanced recommendations (2 Safe, 2 Target, 2 Reach)
  - Implementation checklist and timeline
  - **V3 roadmap: Semantic program matching with vector embeddings**

#### Alternative Proposals (For Reference)
- **[RECOMMENDATION_ENGINE_V2_PROPOSAL.md](./RECOMMENDATION_ENGINE_V2_PROPOSAL.md)** - Pragmatic V2 using avg GPA/SAT
  - Requires validated university academic averages
  - Academic index comparison for classification
  - More precise than V2 Lite, but data-dependent
  
- **[draft.md](./draft.md)** - Original V2 draft (SUPERSEDED)
  - Required 25th/75th percentiles (unvalidated)
  - Complex embedding pipeline
  - 2-3 months implementation time

### Comparison Documents
- **[VERSION_COMPARISON.md](./VERSION_COMPARISON.md)** - All versions compared
  - Feature-by-feature comparison matrix
  - Data requirements for each version
  - Implementation complexity and timeline
  - Decision matrix: which version to choose
  
- **[V2_COMPARISON.md](./V2_COMPARISON.md)** - Original draft vs. Pragmatic V2
  - Detailed technical comparison
  - Side-by-side examples with real universities
  - Migration path V1 → V2 → V3

- **[V2_SUMMARY.md](./V2_SUMMARY.md)** - Executive summary of Pragmatic V2
  - Quick reference for pragmatic approach
  - Trade-offs and benefits
  - Testing strategy

---

## 🚀 Quick Start: Which Document to Read?

### If you want to understand the current system:
→ Read **[RECOMMENDATION_ENGINE_GUIDE.md](./RECOMMENDATION_ENGINE_GUIDE.md)**

### If you want to implement V2 NOW:
1. Read **[EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md)** (5 min)
2. Read **[RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md)** (20 min)
3. Start implementing (3-5 days)

### If you want to understand all options:
→ Read **[VERSION_COMPARISON.md](./VERSION_COMPARISON.md)**

### If you want to plan V3 semantic features:
→ See Part 10 of **[RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md)**

---

## 🎯 Recommended Path

```
┌─────────────────────────────────────────────────┐
│  Step 1: Understand Current System             │
│  📖 Read: RECOMMENDATION_ENGINE_GUIDE.md        │
└────────────────────┬────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────┐
│  Step 2: Review V2 Lite Proposal               │
│  📖 Read: EXECUTIVE_SUMMARY.md (quick)          │
│  📖 Read: RECOMMENDATION_ENGINE_V2_LITE.md      │
└────────────────────┬────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────┐
│  Step 3: Approve & Implement                    │
│  ⏱️  Timeline: 3-5 days                         │
│  🎯 Deliverable: Classification + AI enrichment │
└────────────────────┬────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────┐
│  Step 4: Stabilize & Collect Feedback          │
│  ⏱️  Timeline: 2-3 weeks                        │
│  📊 Monitor: User engagement and satisfaction   │
└────────────────────┬────────────────────────────┘
                     ↓
┌─────────────────────────────────────────────────┐
│  Step 5: Plan V3 Semantic Features             │
│  ⏱️  Timeline: 5-7 weeks                        │
│  🚀 Deliverable: Vector program matching        │
└─────────────────────────────────────────────────┘
```

---

## 📊 Version Summary

| Version | Status | Data Needed | Timeline | Complexity |
|---------|--------|-------------|----------|------------|
| **V1** | ✅ Live | Current data | Shipped | Baseline |
| **V2 Lite** | 🎯 Recommended | Acceptance rate only | 3-5 days | Low |
| **V2 Pragmatic** | ⏸️ Deferred | Acceptance + avg GPA/SAT | 1-2 weeks | Medium |
| **V2 Draft** | ❌ Superseded | Percentiles + embeddings | 2-3 months | High |
| **V3** | 📅 Planned | V2 + program embeddings | 5-7 weeks | Medium-High |

---

## 🔑 Key Concepts

### Classification Tiers (V2 Lite)

- **SAFE**: Acceptance rate > 75%
  - Universities with high acceptance rates
  - Student meets basic requirements
  
- **TARGET**: Acceptance rate 25-50%
  - Balanced selectivity
  - Competitive but achievable
  
- **REACH**: Acceptance rate < 25%
  - Highly selective universities
  - Competitive for most students

### AI Enrichment (V2 Lite Critical Component)

The AI enricher compensates for lack of detailed academic comparison data by providing:

1. **Personalized Reasons** - Why this school matches the student's profile
2. **Improvement Suggestions** - Actionable advice to strengthen application
3. **Competitive Context** - What the acceptance rate means for this student
4. **Fit Highlights** - Why the fit score is high/moderate

### V3 Semantic Matching (Future)

Uses vector embeddings to find semantically similar programs:
- Student searches "Artificial Intelligence"
- V3 also finds "Machine Learning Systems", "Data Science", etc.
- Discovers programs beyond exact CIP code matches

---

## 📝 Implementation Checklist

### V2 Lite (3-5 days)

- [ ] Review [RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md)
- [ ] Create `recommendation-classifier-lite.ts` (acceptance rate tiers)
- [ ] Create `recommendation-enricher-v2.ts` (enhanced AI prompts)
- [ ] Update `recommendation-engine.ts` (add classification + 2-2-2 selection)
- [ ] Update constants (acceptance rate thresholds)
- [ ] Update UI (classification badges)
- [ ] Test with real student profiles
- [ ] Deploy to production

### V3 (5-7 weeks after V2 stable)

- [ ] Review Part 10 of [RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md)
- [ ] Audit and clean program titles
- [ ] Select embedding model (OpenAI vs. Gemini)
- [ ] Generate embeddings for all programs
- [ ] Install pgvector extension
- [ ] Create vector index on programs table
- [ ] Implement vector search queries
- [ ] Build "Related Programs" UI
- [ ] Test similarity thresholds
- [ ] Deploy to production

---

## 🤔 Decision Guide

### Should you implement V2 Lite?

✅ **YES if:**
- You need classification NOW (3-5 days)
- University avg GPA/SAT data is not validated
- You want to move fast and iterate
- You're okay with acceptance-rate-based classification
- AI enrichment can compensate for missing data

❌ **NO if:**
- University academic averages are fully validated → Consider V2 Pragmatic
- You can wait 2-3 months → Consider V2 Original Draft
- You need 100% precision in classification → Wait for validated data

### Should you plan V3 now?

✅ **YES if:**
- V2 is stable and users are satisfied
- You want to improve program discovery
- You can dedicate 5-7 weeks to implementation
- You have budget for embedding generation

❌ **NO if:**
- V2 is not yet stable → Focus on V2 first
- Users are not asking for better program discovery
- Higher priority features exist

---

## 📞 Support

### Questions about current V1 system?
→ See [RECOMMENDATION_ENGINE_GUIDE.md](./RECOMMENDATION_ENGINE_GUIDE.md) "Common Issues & Solutions"

### Questions about V2 Lite implementation?
→ See [RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md) Part 7 "Implementation Checklist"

### Questions about which version to choose?
→ See [VERSION_COMPARISON.md](./VERSION_COMPARISON.md) "Decision Matrix"

### Questions about V3 semantic features?
→ See [RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md) Part 10 "V3 - Semantic Program Matching"

---

## 🏆 Recommended Action

**Implement V2 Lite this week:**
1. Read [EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md) (5 min)
2. Read [RECOMMENDATION_ENGINE_V2_LITE.md](./RECOMMENDATION_ENGINE_V2_LITE.md) (20 min)
3. Approve scope and allocate 1 developer for 3-5 days
4. Start implementation using Part 7 checklist
5. Ship classification + AI enrichment to production
6. Monitor for 2-3 weeks, then plan V3

**Result:** Students get Safe/Target/Reach classification with actionable guidance in less than a week, with minimal risk and cost.

---

## 📅 Last Updated

- **V1 Guide**: November 2024
- **V2 Lite Proposal**: November 2024
- **V3 Roadmap**: November 2024

---

**Ready to start?** → Begin with [EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md) 🚀

