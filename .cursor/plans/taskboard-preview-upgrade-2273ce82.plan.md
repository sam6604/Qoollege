<!-- 2273ce82-4a26-4f9a-ba18-f374d6a593ab 39f4c281-7f43-4da4-a583-16806fe5891a -->
# Recommendations Preview Mode Plan

## Overview

Instead of redirecting non-subscribed users away from the recommendations page, we'll show them a visually appealing preview that demonstrates the value of the AI-powered recommendation engine by explaining what data is used and how it creates personalized matches.

## Implementation Steps

### 1. Create Preview Component

**File: `src/components/dashboard/recommendations-preview.tsx` (NEW)**

Create a client component that showcases the recommendation engine's value proposition:

- **Top Section**: Eye-catching header explaining "How We Find Your Perfect College Match"
- **Data Showcase Grid**: Visual cards showing what data the engine analyzes:
  - 📚 Educational Background (GPA, SAT/ACT, course rigor, academic achievements)
  - 🎯 Academic Interests (Majors, programs, career goals - from themes data)
  - 📍 Geography (State preferences, campus setting: urban/suburban/rural)
  - 🏫 Campus Culture (School size, campus setting, type: public/private)
  - ⚽ Athletics (Collegiate sports, divisions, gender-specific)
  - 🎭 Extracurriculars (Activities, clubs, interests)
- **How It Works Section**: 3-step visual explanation:

  1. "We analyze your complete profile"
  2. "Our AI matches you with 1000+ colleges"
  3. "You get personalized safety, target, and reach schools"

- **Sample Result Teaser**: Mock recommendation cards showing 2-3 sample colleges with blurred/locked content
- **Floating Upgrade Button**: Sticky bottom-right CTA button
- **Upgrade Popup Integration**: Wire up the `UpgradePopup` component

### 2. Update Server Page Logic

**File: `src/app/(dashboard)/recommendations/page.tsx`**

Modify lines 100-103:

```typescript
// BEFORE:
if (effectiveUser.stripeSubscriptionStatus !== "active") {
  redirect("/");
}

// AFTER:
const isPreviewMode = effectiveUser.stripeSubscriptionStatus !== "active";
```

Then update the return statement to conditionally render:

```typescript
if (isPreviewMode) {
  return <RecommendationsPreview user={user} isLinked={isLinked} />;
}

return <DashboardContent user={user} isLinked={isLinked} />;
```

### 3. Design & UX Enhancements

**Styling approach:**

- Use gradient backgrounds (from-primary/5 to-primary/10) for premium feel
- Animated elements with `framer-motion` for engagement
- Icons from `lucide-react` for each data category
- Card-based layout with subtle shadows and borders
- Responsive grid (1 column mobile, 2-3 columns desktop)
- Blur effect on sample recommendation cards to tease locked content

### 4. Integration Points

**Import and wire up:**

- Import `RecommendationsPreview` in `page.tsx`
- Pass necessary user props (`user`, `isLinked`)
- Handle upgrade success callback (refresh page to show real recommendations)
- Ensure upgrade popup state management works correctly

## Key Files

1. **`src/components/dashboard/recommendations-preview.tsx`** (NEW) - Main preview component
2. **`src/app/(dashboard)/recommendations/page.tsx`** (MODIFY) - Server component logic
3. **`src/components/ui/upgrade-popup.tsx`** (EXISTING) - Already created, will be used

## Value Proposition Messaging

The preview should emphasize:

- **Personalization**: "Tailored specifically to YOUR unique profile"
- **AI-Powered**: "Advanced matching algorithm analyzes 1000+ colleges"
- **Comprehensive**: "Considers 7+ factors including academics, location, athletics, and more"
- **Categorized Results**: "Safety, Target, and Reach schools based on your stats"
- **Time-Saving**: "Skip hours of research - get your matches instantly"

## Technical Considerations

- Server component handles auth and subscription check
- Preview component is client-side for interactivity
- Reuse existing UI components (Button, Card, etc.)
- Maintain consistency with taskboard preview styling
- Ensure responsive design works on all screen sizes

### To-dos

- [ ] Create recommendations-preview.tsx with value proposition and data showcase
- [ ] Modify page.tsx to use preview mode instead of redirecting
- [ ] Wire up upgrade popup and floating button
- [ ] Test preview mode and ensure smooth UX