export interface HelpSection {
  title: string;
  content: string;
  type: 'overview' | 'guide' | 'troubleshooting' | 'glossary';
}

export interface TabHelpContent {
  tabName: string;
  quickOverview: string;
  sections: HelpSection[];
}

export const helpContent: Record<string, TabHelpContent> = {
  programs: {
    tabName: "Programs",
    quickOverview: "Manage your university's academic programs, set pricing types, and configure costs. The summary shows you program validity and pricing distribution at a glance.",
    sections: [
      {
        title: "Understanding Your Programs Summary",
        type: "overview",
        content: `
**Program Status:**
• ✅ **Valid Programs**: Have all required fields (title, credits, level, CIP code)
• ❌ **Invalid Programs**: Missing one or more required fields - these need to be completed

**Pricing Types:**
• 🔍 **Unknown**: No pricing type selected yet - you need to choose Credit-Based or Flat Fee
• 🧮 **Credit-Based**: Price calculated as credits × cost per credit (flexible for different program lengths)
• 💰 **Flat Fee**: Fixed price regardless of credits (simple, predictable pricing)

**Overrides:**
• **Rule Overrides**: Special pricing rules for specific degree types (e.g., all Master's programs cost more)
• **Program Overrides**: Individual programs with custom pricing (e.g., one specific program has unique costs)
        `
      },
      {
        title: "Adding & Editing Programs",
        type: "guide",
        content: `
**To Add a New Program:**
1. Click the "+" button in the programs list
2. Fill in the required fields: Title, Level, Duration, CIP Code
3. Choose a pricing type (Credit-Based or Flat Fee)
4. Set credits (for Credit-Based) or flat fees
5. Click "Save Program"

**To Edit an Existing Program:**
1. Click on the program name in the left list
2. Make your changes in the right panel
3. Changes are saved automatically

**Required Fields (must be completed for valid programs):**
• Program Title
• Academic Level (Associate's, Bachelor's, etc.)
• Total Credits
• CIP Code (Classification of Instructional Programs)
        `
      },
      {
        title: "Choosing the Right Pricing Type",
        type: "guide",
        content: `
**Use Credit-Based When:**
• Programs have different credit requirements
• You want pricing to scale with program length
• Students pay per credit hour
• Most traditional degree programs

**Use Flat Fee When:**
• All programs in a category cost the same
• Simplified billing and pricing
• Professional programs or certificates
• You want predictable revenue per student

**Unknown Type:**
• Temporary state when you haven't decided yet
• These programs won't have pricing calculations
• Should be changed to Credit-Based or Flat Fee
        `
      },
      {
        title: "Common Issues & Solutions",
        type: "troubleshooting",
        content: `
**"I have invalid programs"**
→ Click on red programs in the list to see what fields are missing
→ Complete the missing information (usually credits or CIP code)

**"My totals don't match between tabs"**
→ The Programs tab shows current data, other tabs might be cached
→ Refresh the page or save changes to sync everything

**"I can't see pricing calculations"**
→ Make sure you've set up default pricing in Cost Per Credit or Flat Fee tabs first
→ Choose Credit-Based or Flat Fee pricing type for the program

**"Override pricing isn't working"**
→ Check that your degree-specific rules are set up in the pricing tabs
→ Verify the degree type matches between program and pricing rules
        `
      },
      {
        title: "Pricing Terms Explained",
        type: "glossary",
        content: `
**Auto-Calculated**: Uses default pricing rules you've set up
**Manual Override**: Custom pricing for specific programs
**In-State**: Resident student pricing (usually lower)
**Out-of-State**: Non-resident student pricing (usually higher)
**CIP Code**: Federal classification number for academic programs
**Credits**: Academic units representing course workload (usually 1-4 per course)
        `
      }
    ]
  },

  costPerCredit: {
    tabName: "Cost Per Credit",
    quickOverview: "Set up cost per credit pricing for programs that charge based on the number of credit hours. Configure default pricing and degree-specific overrides.",
    sections: [
      {
        title: "Cost Per Credit Basics",
        type: "overview",
        content: `
**How Cost Per Credit Works:**
• Students pay: Credits × Cost Per Credit = Total Program Cost
• Example: 120 credits × $400/credit = $48,000 total

**Your Summary Shows:**
• 🧮 **Credit-Based Programs**: How many programs use this pricing model
• ✅ **With Credits**: Programs that have credit amounts specified
• ❌ **Missing Credits**: Programs that need credit amounts added
• 💰 **Default Pricing**: Your base cost per credit rates
• ⚙️ **Overrides**: Special pricing for specific degree types
        `
      },
      {
        title: "Setting Up Default Pricing",
        type: "guide",
        content: `
**Step 1: Enter Default Costs**
1. Enter "In-State Cost Per Credit" (for resident students)
2. Enter "Out-of-State Cost Per Credit" (for non-resident students)
3. Click "Create Pricing Rules" or "Update Pricing" if rules exist

**Step 2: Verify in Programs**
1. Go to Programs tab
2. Set programs to "Credit-Based" pricing type
3. Enter credit amounts for each program
4. You'll see auto-calculated total costs

**Example Setup:**
• In-State: $350/credit
• Out-of-State: $550/credit
• Bachelor's Program (120 credits):
  - In-State Total: $42,000
  - Out-of-State Total: $66,000
        `
      },
      {
        title: "Degree-Specific Overrides",
        type: "guide",
        content: `
**When to Use Overrides:**
• Graduate programs cost more than undergraduate
• Professional programs have premium pricing
• Certain degrees require special equipment/resources

**How to Add Override:**
1. Click "+ Add Degree Type Override"
2. Choose degree type (Bachelor's, Master's, etc.)
3. Enter custom in-state and out-of-state costs
4. Save the override

**Example:**
• Default: $400/credit
• Master's Override: $600/credit
• Doctoral Override: $800/credit

**Result:** All Master's programs automatically use $600/credit instead of $400
        `
      },
      {
        title: "Common Issues & Solutions",
        type: "troubleshooting",
        content: `
**"Programs don't show calculated costs"**
→ Make sure programs are set to "Credit-Based" pricing type in Programs tab
→ Verify programs have credit amounts specified

**"My override isn't working"**
→ Check that the degree type exactly matches between program and override
→ Save the override and refresh the Programs tab

**"Missing credits count is high"**
→ Go to Programs tab and add credit amounts to programs that show "Invalid"
→ Credits are required for cost calculations

**"Can't save default pricing"**
→ Both in-state and out-of-state costs are required
→ Make sure values are positive numbers
        `
      },
      {
        title: "Pricing Terms Explained",
        type: "glossary",
        content: `
**Cost Per Credit**: Amount charged for each academic credit hour
**Credit Hour**: Unit of academic work (typically 1 credit = 1 hour of class per week)
**In-State/Resident**: Student living in the same state as the university
**Out-of-State/Non-Resident**: Student from a different state (usually pays more)
**Default Pricing**: Base rates that apply to all degree types unless overridden
**Degree Override**: Special pricing for specific degree levels (Bachelor's, Master's, etc.)
        `
      }
    ]
  },

  flatFeePricing: {
    tabName: "Flat Fee Pricing",
    quickOverview: "Set up fixed pricing for programs regardless of credit hours. Configure default flat fees and degree-specific overrides for predictable program costs.",
    sections: [
      {
        title: "Flat Fee Pricing Basics",
        type: "overview",
        content: `
**How Flat Fee Works:**
• Students pay the same amount regardless of credits
• Simple, predictable pricing for both students and university
• Good for certificates, professional programs, or standardized degrees

**Your Summary Shows:**
• 💰 **Flat Fee Programs**: How many programs use fixed pricing
• ✅ **Default Pricing**: Your base flat fee amounts (if configured)
• 🧮 **Auto-Calculated**: Programs using default or degree-specific rules
• ⚙️ **Overrides**: Programs with custom flat fees or degree-specific rules
        `
      },
      {
        title: "Setting Up Default Flat Fees",
        type: "guide",
        content: `
**Step 1: Configure Default Pricing**
1. Enter "In-State Fee" (fixed amount for residents)
2. Enter "Out-of-State Fee" (fixed amount for non-residents)
3. Click "Save" to create default rules

**Step 2: Apply to Programs**
1. Go to Programs tab
2. Set programs to "Flat Fee" pricing type
3. Programs will automatically use your default fees
4. Override individual programs if needed

**Example Setup:**
• Default In-State: $25,000
• Default Out-of-State: $35,000
• All Bachelor's programs automatically cost $25,000/$35,000
        `
      },
      {
        title: "Degree-Specific Rules vs Program Overrides",
        type: "guide",
        content: `
**Degree-Specific Rules:**
• Apply to ALL programs of a specific degree type
• Example: All Master's programs cost $30,000
• Set up in the "Degree-Specific Overrides" section below

**Program-Level Overrides:**
• Apply to individual programs only
• Example: One specific Master's program costs $35,000
• Set up in the Programs tab for individual programs

**Priority Order:**
1. Individual program override (highest priority)
2. Degree-specific rule
3. Default flat fee (lowest priority)

**When Programs Use What:**
• Program has custom fee → Uses program's custom fee
• No custom fee but degree rule exists → Uses degree rule
• Neither exists → Uses default flat fee
        `
      },
      {
        title: "Common Issues & Solutions",
        type: "troubleshooting",
        content: `
**"My program count doesn't match"**
→ Count shows programs set to "Flat Fee" pricing type in Programs tab
→ Check Programs tab to see which programs are set to Flat Fee

**"Auto-calculated programs showing wrong fee"**
→ Check if there's a degree-specific rule overriding the default
→ Verify the program's degree type matches your rules

**"Can't see flat fee amounts in Programs"**
→ Make sure you've set up default pricing in this tab first
→ Set programs to "Flat Fee" pricing type in Programs tab

**"Override count seems wrong"**
→ "Degree overrides" counts rules for degree types
→ "Program overrides" counts individual programs with custom fees
→ Both are shown separately in the summary
        `
      },
      {
        title: "Pricing Terms Explained",
        type: "glossary",
        content: `
**Flat Fee**: Fixed amount regardless of credits or courses taken
**Default Rule**: Base flat fee that applies unless overridden
**Degree-Specific Rule**: Custom flat fee for all programs of a degree type
**Program Override**: Custom flat fee for one specific program
**Auto-Calculated**: Uses default or degree-specific rules (not custom program fees)
**Manual Override**: Custom fees set at the program level
        `
      }
    ]
  }
};

export type HelpTabKey = keyof typeof helpContent;