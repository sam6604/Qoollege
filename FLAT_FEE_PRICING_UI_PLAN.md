# FlatFeePricingRule UI Requirements & Implementation Plan

Based on the exploration of the current system using Playwright, here's the comprehensive plan for implementing FlatFeePricingRule UI components.

## Current System Analysis

### Existing UI Structure
- **University Management**: Tab-based interface with "Cost Per Credit", "Programs", and other sections
- **Pricing Pattern**: Degree-specific overrides displayed in tabular format with edit/delete actions
- **Component Architecture**: React components with TypeScript, using degree-cost-override-row pattern

### Key UI Components Found
- `degree-cost-override-row.tsx` - Template for pricing override management
- Tab-based university editing interface at `/admin/universities/{id}/edit`
- Program management with basic form fields

## UI Requirements for FlatFeePricingRule

### 1. Tab Integration
**Location**: Add "Flat Fee Pricing" tab to existing university edit interface
- Position after "Cost Per Credit" tab
- Always visible (no conditional display)
- Show count of flat fee programs as informational indicator

### 2. Default Pricing Rule Management
**UI Elements**:
- Header: "Default Flat Fee Pricing Rules" with program count info
- Input fields:
  - In-State Fee: `$` input with validation
  - Out-of-State Fee: `$` input with validation
- Save/Cancel buttons
- Status indicator showing if default rule exists
- Note: No toggle required as flat fee and credit-based pricing can coexist

### 3. Degree-Specific Overrides
**Table Structure** (following existing pattern):
- Columns: Degree Type, In-State Fee, Out-of-State Fee, Actions
- Row actions: Edit, Delete
- Add button: "Add Degree Override"

**Degree Types**:
- BACHELORS, MASTERS, DOCTORAL, CERTIFICATE, ASSOCIATE

### 4. Component Architecture

#### Primary Components
```typescript
// Main container
FlatFeePricingTab.tsx
├── ProgramCountInfo.tsx (shows flat fee program count)
├── DefaultPricingSection.tsx
└── DegreeOverridesSection.tsx
    ├── DegreeOverrideRow.tsx (based on degree-cost-override-row pattern)
    └── AddDegreeOverrideForm.tsx

// Program management enhancements
ProgramPricingFields.tsx
├── PricingTypeDropdown.tsx
├── AutoCalculatedDisplay.tsx (shows inherited vs override pricing)
└── FlatFeeFields.tsx
```

#### API Integration
- Use existing university API patterns
- Integrate with `/flat_fee_pricing_rules/` endpoints
- Real-time validation and error handling

### 5. User Experience Flow

#### Default Rule Setup
1. University admin accesses flat fee pricing tab
2. Sets default in-state and out-of-state fees
3. System validates positive fee amounts
4. Save creates default rule via API

#### Override Management
1. Click "Add Degree Override"
2. Select degree type from dropdown
3. Set specific fees for that degree
4. Validate against existing overrides (no duplicates)
5. Save creates degree-specific rule

#### Edit/Delete Operations
1. Inline editing similar to cost per credit pattern
2. Confirmation dialogs for delete operations
3. Cascade considerations for related programs

### 6. Validation Requirements

#### Frontend Validation
- Required fields: Both fee amounts when enabled
- Positive numbers only
- No duplicate degree overrides
- Fee format validation (currency)

#### Error Handling
- API error display following existing patterns
- Field-level validation messages
- Network error handling

### 7. Integration Points

#### Program Management
- Add pricing type dropdown to switch between "Credit-Based" and "Flat Fee"
- Conditional fields based on pricing type selection
- Integration with flat fee pricing rules
- Auto-calculated vs Manual override indication:
  - Show auto-calculated flat fee from rules with strikethrough when manually overridden
  - Clear visual distinction between inherited and custom pricing

#### Program Listing Updates
- Add "Pricing Type" column to program lists
- Display credit amount for credit-based programs
- Display flat fee amount for flat fee programs
- Remove "Duration" column from program list summary
- Special handling for "UNKNOWN" pricing type with distinct visual indicator

#### University Display
- Show pricing information in university detail view
- Program listings with pricing type indicators
- Admin dashboard pricing summary
- Flat fee program count in tab header

#### Pricing Validation Updates
- Include flat fee validation in program validation logic
- Handle "UNKNOWN" pricing type in validation
- Cross-validation between pricing type and required fields

### 8. Implementation Priority

#### Phase 1: Core Functionality
1. FlatFeePricingTab component
2. Default pricing rule management
3. Basic validation and API integration

#### Phase 2: Advanced Features
1. Degree-specific override management
2. Enhanced validation and error handling
3. Program integration updates

#### Phase 3: Polish & Enhancement
1. Advanced UI/UX improvements
2. Bulk operations
3. Reporting and analytics integration

### 9. Technical Considerations

#### State Management
- Follow existing university edit state patterns
- Local state for unsaved changes
- Optimistic updates with rollback

#### Styling
- Consistent with existing admin interface
- Responsive design for mobile/tablet
- Accessibility compliance

#### Performance
- Lazy loading for large override lists
- Debounced API calls for validation
- Efficient re-rendering strategies

## File Structure

### New Components to Create
```
src/components/admin/universities/
├── flat-fee-pricing/
│   ├── FlatFeePricingTab.tsx
│   ├── ProgramCountInfo.tsx
│   ├── DefaultPricingSection.tsx
│   ├── DegreeOverridesSection.tsx
│   ├── DegreeOverrideRow.tsx
│   └── AddDegreeOverrideForm.tsx
└── programs/
    ├── ProgramPricingFields.tsx (enhancement)
    ├── PricingTypeDropdown.tsx
    ├── AutoCalculatedDisplay.tsx
    ├── FlatFeeFields.tsx
    └── ProgramListEnhancements.tsx (pricing type column)
```

### API Integration Files
```
src/lib/api/
├── flat-fee-pricing-rules.ts
└── types/
    └── pricing.ts
```

### Type Definitions
```typescript
export interface FlatFeePricingRule {
  id: string;
  university_id: string;
  designation: DesignationType | null;
  flat_fee_in_state: number;
  flat_fee_out_of_state: number;
  created_at: string;
  updated_at: string;
}

export enum DesignationType {
  BACHELORS = "BACHELORS",
  MASTERS = "MASTERS",
  DOCTORAL = "DOCTORAL",
  CERTIFICATE = "CERTIFICATE",
  ASSOCIATE = "ASSOCIATE"
}

export enum PricingType {
  UNKNOWN = "UNKNOWN",
  CREDIT_BASED = "CREDIT_BASED",
  FLAT_FEE = "FLAT_FEE"
}
```

## Implementation Steps

### Step 1: Setup Types and API
1. Create pricing type definitions
2. Implement API client for flat fee pricing rules
3. Add types to existing university interfaces

### Step 2: Core Tab Component
1. Create FlatFeePricingTab component
2. Add tab to university edit interface
3. Implement basic layout and navigation

### Step 3: Default Pricing Management
1. Create DefaultPricingSection component
2. Implement toggle and form controls
3. Add API integration for default rules

### Step 4: Override Management
1. Create DegreeOverridesSection component
2. Implement table display and row components
3. Add CRUD operations for overrides

### Step 5: Program Integration
1. Update program forms with pricing type dropdown
2. Add conditional flat fee fields with auto-calculated display
3. Integrate with flat fee pricing rules for inheritance
4. Update program lists to show pricing type and remove duration
5. Add special handling for UNKNOWN pricing type

### Step 6: Testing & Polish
1. Manual testing using Playwright for UI flows
2. Implement error handling and validation
3. Performance optimization and accessibility

## Success Criteria

- [ ] Flat Fee Pricing tab is always visible with program count info
- [ ] University admins can create and manage default flat fee pricing (no toggle)
- [ ] Degree-specific overrides can be added, edited, and deleted
- [ ] Program forms include pricing type dropdown (Credit-Based/Flat Fee)
- [ ] Auto-calculated pricing shows with strikethrough when overridden
- [ ] Program lists show pricing type and appropriate pricing amount
- [ ] Duration column removed from program list summary
- [ ] UNKNOWN pricing type handled with distinct visual indicator
- [ ] UI follows existing design patterns and accessibility standards
- [ ] API integration works seamlessly with backend endpoints
- [ ] Comprehensive error handling and validation including flat fee types
- [ ] Mobile-responsive design
- [ ] Manual testing coverage using Playwright for all UI flows

## Key Design Decisions

### Coexistence Model
- Flat fee and credit-based pricing models coexist within the same university
- No university-level toggle required - pricing type is program-specific
- Flat Fee Pricing tab always visible for clarity and consistency

### Auto-calculated vs Manual Override
- Programs inherit flat fee pricing from university rules (default or degree-specific)
- Manual overrides at program level are clearly indicated
- Strikethrough display for auto-calculated values when overridden
- Clear visual distinction between inherited and custom pricing

### Program List Enhancements
- Added "Pricing Type" column replacing "Duration"
- Dynamic display: credits for credit-based, fees for flat fee
- Special visual treatment for "UNKNOWN" pricing type
- Improved information density and relevance

### Validation Strategy
- Program-level validation includes flat fee requirements
- "UNKNOWN" pricing type handled gracefully in validation
- Cross-field validation between pricing type and required fields
- Real-time feedback for pricing type changes

## Notes

This implementation plan provides a comprehensive roadmap for implementing FlatFeePricingRule UI components that seamlessly integrate with the existing system while maintaining consistency with current design patterns and user experience standards. The plan emphasizes coexistence of pricing models, clear visual feedback for pricing inheritance, and enhanced program management capabilities.