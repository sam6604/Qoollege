# Backend Migration Progress

> Python Backend → Next.js Migration Tracker

---

## 🚀 Priority 1

### Customer Side

- [x] Auth, Password Reset
- [x] Onboarding / Role Selection
- [x] University Filtering & Detailed Page
- [x] Ollie
      --- [ ] Ollie / Revised Check / Message Limiting & Upgrade to Premium
- [x] Test Prep
- [x] Essay Genie
- [x] Settings
- [x] Payment Gateway Webhook Route & Handling. This can be tested via Stripe CLI only, until we do a successful deployment. In the meantime, directly change the IsActive flag to true in DB, to simulate a paid user.
- [x] Preferences
- [ ] Recommendations

### Admin

- [ ] University Dashboard
- [ ] University Validation

---

## 📋 Priority 2

### Customer Side

- [ ] Parent Module
- [ ] Password Change from Account Settings

### Admin

- [ ] Users Dashboard & Access Management combined, with recommendations. Serverside / paginated user search.
- [ ] Recommendation Playground
- [ ] Test Prep Question Handling
- [ ] Interests Management
- [ ] PIQ Management
