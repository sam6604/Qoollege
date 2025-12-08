/**
 * User-friendly status messages for recommendations
 * Migrated from Python backend constants/recommendation_status.py
 */

import { RecommendationStatus } from "@/constants/recommendation-status";
import type { StatusDetails } from "@/types/recommendation";
import { error } from "console";

export function getUserMessage(status: string): StatusDetails {
  switch (status) {
    // Success States
    case RecommendationStatus.NEW:
      return {
        title: "Starting Recommendations",
        message:
          "We're beginning to analyze your profile and generate recommendations.",
        action: null,
      };

    case RecommendationStatus.PROCESSING:
      return {
        title: "Generating Recommendations",
        message:
          "We're analyzing universities that match your profile. This usually takes just a few moments.",
        action: null,
      };

    case RecommendationStatus.COMPLETED:
      return {
        title: "Enhancing Your Recommendations",
        message:
          "Your college matches are ready! We're currently adding personalized insights and suggestions.",
        action: null,
      };

    case RecommendationStatus.COMPLETED_WITH_ENRICHMENT:
      return {
        title: "Enhanced Recommendations Ready",
        message:
          "We've analyzed your profile and found personalized college matches for you.",
        action: null,
      };

    // Warning States
    case RecommendationStatus.WARNING_ENRICHMENT_FAILED:
      return {
        title: "Recommendations Ready (Limited Details)",
        message:
          "Your recommendations are available, but we couldn't add some enhanced insights. All core recommendations are intact.",
        action: null,
      };

    case RecommendationStatus.WARNING_LIMITED_RESULTS:
      return {
        title: "Limited Recommendations",
        message:
          "We found some college matches, but fewer than usual. Consider broadening your preferences for more options.",
        action: "Review and update your preferences",
      };

    case RecommendationStatus.WARNING_INCOMPLETE_DATA:
      return {
        title: "Recommendations Generated with Limited Data",
        message:
          "We found some great college matches for you! However, with more complete profile information, we could provide even better recommendations.",
        action: "Complete your profile for better matches",
      };

    // Error States - Data Issues
    case RecommendationStatus.ERROR_EDUCATION_NOT_FOUND:
      return {
        title: "Academic Details Needed",
        message:
          "To match you with colleges where you'll thrive academically, we need your educational background including your GPA, courses, and academic achievements.",
        action: "Add Education Details",
      };

    case RecommendationStatus.ERROR_CGPA_NOT_FOUND:
      return {
        title: "GPA Required",
        message:
          "Your GPA helps us match you with universities where you have the best chance of admission and success.",
        action: "Add your GPA in education settings",
      };

    case RecommendationStatus.ERROR_MAJOR_NOT_FOUND:
      return {
        title: "Choose Your Academic Path",
        message:
          "Help us find colleges that excel in your areas of interest! Tell us about the subjects and career paths that excite you most.",
        action: "Select your preferred majors",
      };

    case RecommendationStatus.ERROR_PREFERENCES_INVALID:
      return {
        title: "Update Your Preferences",
        message:
          "Some of your preferences couldn't be processed. Please review and update them so we can find your perfect college matches.",
        action: "Review preferences",
      };

    case RecommendationStatus.ERROR_TEST_SCORES_INVALID:
      return {
        title: "Check Your Test Scores",
        message:
          "The SAT or ACT scores in your profile appear invalid. Please verify and update them for accurate recommendations.",
        action: "Update test scores",
      };

    // Error States - Processing Issues
    case RecommendationStatus.ERROR_NO_MATCHING_UNIVERSITIES:
      return {
        title: "No Matches Found",
        message:
          "We couldn't find colleges matching all your criteria. Try adjusting your preferences to explore more options.",
        action: "Adjust your preferences",
      };

    case RecommendationStatus.ERROR_INVALID_RESPONSE_FORMAT:
      return {
        title: "Processing Issue",
        message:
          "There was a technical issue processing your recommendations. Our team has been notified. Please try again in a few minutes.",
        action: "Try again later",
      };

    case RecommendationStatus.ERROR_DATABASE_CONNECTION:
      return {
        title: "Connection Issue",
        message:
          "We're having trouble accessing our college database right now. Please try again in a few moments.",
        action: "Try again",
      };

    case RecommendationStatus.ERROR_EXTERNAL_API_FAILURE:
      return {
        title: "Service Temporarily Unavailable",
        message:
          "Our recommendation service is temporarily unavailable. We're working to restore it quickly. Please try again in a few minutes.",
        action: "Try again later",
      };

    case RecommendationStatus.ERROR_RECOMMENDATION_ENGINE:
      console.error("Error in recommendation engine:", status);
      console.error("Error details:", error);
      console.error("Error stack:", error instanceof Error ? error.stack : undefined);
      return {
        title: "System Error",
        message:
          "An unexpected error occurred while generating recommendations. Our team has been notified and is working to resolve this quickly.",
        action: "Contact support if this persists",
      };

    // Error States - Business Logic
    case RecommendationStatus.ERROR_SUBSCRIPTION_INACTIVE:
      return {
        title: "Subscription Required",
        message:
          "An active subscription is needed to access personalized college recommendations.",
        action: "Upgrade to premium",
      };

    case RecommendationStatus.ERROR_USER_NOT_AUTHORIZED:
      return {
        title: "Access Restricted",
        message:
          "You don't have permission to access recommendations. Please contact support if you believe this is an error.",
        action: "Contact support",
      };

    case RecommendationStatus.ERROR_RATE_LIMIT_EXCEEDED:
      return {
        title: "Too Many Requests",
        message:
          "You've made too many recommendation requests recently. Please wait a few minutes before trying again.",
        action: "Wait and try again",
      };

    case RecommendationStatus.ERROR_CONCURRENT_REQUEST:
      return {
        title: "Request In Progress",
        message:
          "A recommendation request is already being processed. Please wait for it to complete.",
        action: "Wait for current request",
      };

    // System States
    case RecommendationStatus.CANCELLED:
      return {
        title: "Request Cancelled",
        message: "This recommendation request was cancelled.",
        action: "Start a new recommendation request",
      };

    case RecommendationStatus.EXPIRED:
      return {
        title: "Recommendations Expired",
        message:
          "These recommendations have expired. Generate new ones to see updated matches.",
        action: "Generate new recommendations",
      };

    case RecommendationStatus.PENDING_RETRY:
      return {
        title: "Retrying Request",
        message:
          "We're retrying your recommendation request after a temporary issue.",
        action: null,
      };

    default:
      return {
        title: "Unknown Status",
        message: "An unexpected status occurred. Please contact support.",
        action: "Contact support",
      };
  }
}
