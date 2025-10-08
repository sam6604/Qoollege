# Recommendation Playground

The Recommendation Playground is a comprehensive admin tool for analyzing and debugging university recommendation logic. It provides detailed insights into why universities are recommended or not recommended for specific student profiles.

## Features x

### 🎯 Comprehensive Analysis
- Shows ALL universities in the filtered dataset, not just matches
- Detailed match analysis for each criteria (Academic, Major, Location, Size, Athletics, Budget)
- Match scores (0-100) for every criteria
- Recommendation tiers (High Match, Good Match, Partial Match, Poor Match)

### 🔍 Flexible Dataset Filtering
- **By State**: Filter universities by state code (e.g., FL, CA, NY)
- **By University Group**: Filter by classification (R1, R2, Liberal Arts, HBCU, Ivy League)
- **By Wildcard Search**: Search university names, cities, or keywords

### 📊 Detailed Results Display
- Interactive university cards with expand/collapse functionality
- Visual match status indicators with color coding
- Sortable and filterable results
- Comprehensive match breakdowns
- Improvement suggestions for each university

### 📈 Analytics and Insights
- Summary statistics (total universities, recommended count, average match score)
- Common mismatch reasons analysis
- Recommendation distribution charts
- Processing time metrics

## Components

### `playground-interface.tsx`
Main container component that orchestrates the entire playground experience:
- Manages state for results, loading, and errors
- Provides tabbed interface (Overview, Universities, Insights)
- Handles API integration and error management

### `playground-form.tsx`
Comprehensive form component for configuration:
- Academic profile input (GPA, SAT, ACT scores)
- Student preferences (majors, states, school size, athletics, budget)
- Dataset filter configuration
- Form validation with Zod schema
- Dynamic field management for arrays (majors, states, etc.)

### `university-results.tsx`
Advanced results display component:
- Search and filter functionality
- Sortable results by different criteria
- Expandable university cards
- Detailed match analysis visualization
- Color-coded status indicators

## API Integration

### Backend Integration
- **Endpoint**: `POST /recommendations/playground/analyze`
- **Authentication**: Requires SUPERUSER role
- **Response**: Comprehensive analysis data with match details

### Frontend API Layer
- **Client API**: `/api/playground/analyze` (Next.js API route)
- **Error Handling**: Comprehensive error management with user-friendly messages
- **Type Safety**: Full TypeScript integration with proper type definitions

## Usage

### Access
1. Navigate to `/admin/playground` (SUPERUSER role required)
2. Configure student academic profile
3. Set student preferences
4. Select dataset filter
5. Click "Analyze Universities"

### Example Analysis Flow
```typescript
// 1. Configure academic profile
const academicProfile = {
  gpa: 3.8,
  sat_composite: 1400,
  act_composite: 32
};

// 2. Set preferences
const preferences = {
  majors: ["Computer Science", "Engineering"],
  preferred_states: ["FL", "CA"],
  budget_max: 50000
};

// 3. Apply dataset filter
const datasetFilter = {
  type: "state",
  value: "FL"
};

// 4. Get comprehensive analysis
const results = await playgroundAnalyze({
  academic_profile: academicProfile,
  preferences: preferences,
  dataset_filter: datasetFilter
});
```

## Match Analysis Criteria

### Academic Requirements
- GPA vs university requirements
- SAT/ACT score comparisons
- Admission percentile matching

### Major Availability
- CIP code matching
- Program availability analysis
- Major-specific recommendations

### Location Preferences
- State/region matching
- Distance calculations
- Location-based scoring

### School Size Preferences
- Enrollment categorization (Small <5K, Medium 5K-15K, Large >15K)
- Size preference matching

### Athletics Programs
- Available sports programs
- Student interest alignment

### Budget Analysis
- Tuition and fee calculations
- Budget constraint evaluation
- Financial aid considerations

## Status Indicators

### Match Status
- 🟢 **PERFECT_MATCH**: 100% alignment
- 🟢 **STRONG_MATCH**: 80-99% alignment
- 🟡 **GOOD_MATCH**: 65-79% alignment
- 🟡 **PARTIAL_MATCH**: 45-64% alignment
- 🔴 **NO_MATCH**: 0-44% alignment

### Recommendation Tiers
- **HIGH_MATCH**: Strongly recommended (80%+ overall score)
- **GOOD_MATCH**: Recommended (65-79% overall score)
- **PARTIAL_MATCH**: Conditional (45-64% overall score)
- **POOR_MATCH**: Not recommended (<45% overall score)

## Development

### Dependencies
- React Hook Form for form management
- Zod for schema validation
- Radix UI components for consistent UI
- Lucide React for icons
- Tailwind CSS for styling

### Type Safety
Full TypeScript integration with comprehensive type definitions:
- `PlaygroundRequest` - API request structure
- `PlaygroundResponse` - API response structure
- `UniversityAnalysis` - Individual university analysis
- `MatchAnalysis` - Detailed match criteria analysis

### Error Handling
- Network error management
- API error propagation
- User-friendly error messages
- Graceful degradation

## Future Enhancements

### Planned Features
- Export analysis results to CSV/PDF
- Historical analysis comparison
- Bulk student profile analysis
- Advanced filtering options
- Real-time collaboration features

### Performance Optimizations
- Result caching
- Virtual scrolling for large datasets
- Background processing for heavy analyses
- Progressive loading

## Security

### Access Control
- SUPERUSER role required
- Session-based authentication
- API token validation

### Data Protection
- No sensitive data logging
- Secure API communication
- Input sanitization
- CSRF protection

## Troubleshooting

### Common Issues
1. **Authentication Errors**: Ensure SUPERUSER role is assigned
2. **Filter No Results**: Check dataset filter configuration
3. **API Timeouts**: Large datasets may require patience
4. **Invalid Responses**: Verify backend API is running

### Debug Information
- Processing time displayed for performance monitoring
- Detailed error messages for troubleshooting
- Request ID tracking for API correlation

## Contributing

When contributing to the playground:
1. Maintain TypeScript strict typing
2. Add proper error handling
3. Include loading states for UX
4. Follow existing component patterns
5. Add comprehensive documentation