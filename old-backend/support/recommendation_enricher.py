import json
import time
import pandas as pd
import logging
from typing import List, Dict, Any
import os
import uuid
from google import genai
from google.genai import types

from app.support.recommendation_engine import RecommendationEnricher

logger = logging.getLogger(__name__)


def _sanitize_for_json(data):
    """Recursively sanitize data to ensure it's JSON serializable."""
    if isinstance(data, dict):
        return {key: _sanitize_for_json(value) for key, value in data.items()}
    elif isinstance(data, list):
        return [_sanitize_for_json(item) for item in data]
    elif isinstance(data, uuid.UUID):
        return str(data)
    elif pd.isna(data):
        return None
    else:
        return data


class AIRecommendationEnricher(RecommendationEnricher):
    """AI-powered recommendation enricher using Gemini API."""
    
    def __init__(self, api_key: str = None, rate_limit_delay: int = 3):
        """Initialize with API key and rate limiting."""
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.rate_limit_delay = rate_limit_delay
        
        if not self.api_key:
            logger.warning("No GEMINI_API_KEY provided - AI enrichment will be disabled")
    
    def enrich(self, recommendations: pd.DataFrame) -> List[Dict[str, Any]]:
        """Enrich recommendations with AI-generated insights."""
        if recommendations.empty:
            logger.warning("No recommendations provided for enrichment")
            return []
        
        if not self.api_key:
            logger.warning("AI enrichment skipped - no API key available")
            return self._fallback_enrichment(recommendations)
        
        try:
            logger.info(f"Starting AI enrichment for {len(recommendations)} recommendations")
            
            # Initialize columns for AI-generated content
            recommendations["reason"] = None
            recommendations["suggest"] = None
            
            for idx, university_row in recommendations.iterrows():
                try:
                    ai_content = self._generate_ai_content(university_row)
                    
                    # Safely assign AI content
                    recommendations.at[idx, "reason"] = ai_content.get("reason", [])
                    recommendations.at[idx, "suggest"] = ai_content.get("suggest", [])
                    
                    # Rate limiting
                    time.sleep(self.rate_limit_delay)
                    
                except Exception as e:
                    logger.warning(f"AI enrichment failed for university {university_row.get('id', 'unknown')}: {e}")
                    # Set default empty lists on failure
                    recommendations.at[idx, "reason"] = []
                    recommendations.at[idx, "suggest"] = []
            
            logger.info("AI enrichment completed successfully")
            return _sanitize_for_json(recommendations.to_dict(orient="records"))
            
        except Exception as e:
            logger.error(f"Critical error in AI enrichment: {e}")
            return self._fallback_enrichment(recommendations)
    
    def _generate_ai_content(self, university_row: pd.Series) -> Dict[str, List[str]]:
        """Generate AI content for a single university recommendation."""
        default_response = {"reason": [], "suggest": []}
        
        try:
            client = genai.Client(api_key=self.api_key)
            
            system_instruction = """
            You are a helpful university recommendation assistant. You have been provided with a university recommendation 
            that our system found to be a good match for the student based on various matching criteria.
            
            Your task is to provide:
            1. Clear, specific reasons why this university is recommended for the student
            2. Helpful suggestions for the student regarding this university
            
            Focus on the match criteria that are true (marked as True in the data) and provide actionable insights.
            Keep reasons and suggestions concise but informative.
            """.strip()
            
            # Configure AI generation
            generate_config = types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.7,
                top_p=0.95,
                top_k=40,
                max_output_tokens=4096,
                response_mime_type="application/json",
                response_schema=genai.types.Schema(
                    type=genai.types.Type.OBJECT,
                    properties={
                        "reason": genai.types.Schema(
                            type=genai.types.Type.ARRAY,
                            items=genai.types.Schema(type=genai.types.Type.STRING),
                        ),
                        "suggest": genai.types.Schema(
                            type=genai.types.Type.ARRAY,
                            items=genai.types.Schema(type=genai.types.Type.STRING),
                        ),
                    },
                ),
            )
            
            # Prepare content for AI
            university_data = json.dumps(university_row.to_dict(), default=str)
            
            contents = [
                types.Content(
                    role="user",
                    parts=[
                        types.Part.from_text(
                            text=f"University Recommendation Data: {university_data}"
                        )
                    ],
                ),
            ]
            
            # Generate AI response
            response = client.models.generate_content(
                model="gemini-2.0-flash", 
                config=generate_config, 
                contents=contents
            )
            
            if not response or not hasattr(response, "text") or not response.text:
                logger.warning("Empty response from AI service")
                return default_response
            
            # Parse JSON response
            parsed_response = json.loads(response.text)
            
            if not isinstance(parsed_response, dict):
                logger.warning("Invalid response format from AI service")
                return default_response
            
            # Validate and clean response
            reasons = parsed_response.get("reason", [])
            suggestions = parsed_response.get("suggest", [])
            
            # Ensure they are lists and filter valid entries
            valid_reasons = [
                reason.strip() for reason in (reasons if isinstance(reasons, list) else [])
                if isinstance(reason, str) and reason.strip()
            ]
            
            valid_suggestions = [
                suggestion.strip() for suggestion in (suggestions if isinstance(suggestions, list) else [])
                if isinstance(suggestion, str) and suggestion.strip()
            ]
            
            return {
                "reason": valid_reasons,
                "suggest": valid_suggestions
            }
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse AI response JSON: {e}")
            return default_response
        except Exception as e:
            logger.error(f"AI content generation failed: {e}")
            return default_response
    
    def enrich_batch(self, recommendations: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Enrich a batch of recommendations efficiently.
        
        This method processes multiple universities together to reduce API calls
        and improve performance.
        
        Args:
            recommendations: List of university recommendation dictionaries
            
        Returns:
            List of enriched recommendation dictionaries
        """
        if not recommendations:
            return []
            
        if not self.api_key:
            logger.warning("AI batch enrichment skipped - no API key available")
            return self._add_empty_enrichment_fields(recommendations)
        
        try:
            logger.info(f"Starting AI batch enrichment for {len(recommendations)} recommendations")
            
            # Process batch together for efficiency
            batch_content = self._generate_batch_ai_content(recommendations)
            
            # Apply enrichment to each recommendation
            for i, rec in enumerate(recommendations):
                if i < len(batch_content):
                    rec.update(batch_content[i])
                else:
                    rec.update({"reason": [], "suggest": []})
            
            logger.info("AI batch enrichment completed successfully")
            return recommendations
            
        except Exception as e:
            logger.error(f"Critical error in AI batch enrichment: {e}")
            return self._add_empty_enrichment_fields(recommendations)
    
    def _generate_batch_ai_content(self, recommendations: List[Dict[str, Any]]) -> List[Dict[str, List[str]]]:
        """Generate AI content for a batch of university recommendations."""
        try:
            client = genai.Client(api_key=self.api_key)
            
            system_instruction = """
            You are a helpful university recommendation assistant. You have been provided with multiple university recommendations 
            that our system found to be good matches for the student based on various matching criteria.
            
            Your task is to provide for EACH university:
            1. Clear, specific reasons why this university is recommended for the student
            2. Helpful suggestions for the student regarding this university
            
            Focus on the match criteria that are true (marked as True in the data) and provide actionable insights.
            Keep reasons and suggestions concise but informative.
            
            Return a JSON array with one object per university in the same order as provided.
            """.strip()
            
            # Configure AI generation for batch processing
            generate_config = types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.7,
                top_p=0.95,
                top_k=40,
                max_output_tokens=8192,  # Higher limit for batch processing
                response_mime_type="application/json",
                response_schema=genai.types.Schema(
                    type=genai.types.Type.ARRAY,
                    items=genai.types.Schema(
                        type=genai.types.Type.OBJECT,
                        properties={
                            "reason": genai.types.Schema(
                                type=genai.types.Type.ARRAY,
                                items=genai.types.Schema(type=genai.types.Type.STRING),
                            ),
                            "suggest": genai.types.Schema(
                                type=genai.types.Type.ARRAY,
                                items=genai.types.Schema(type=genai.types.Type.STRING),
                            ),
                        },
                    ),
                ),
            )
            
            # Prepare batch content for AI
            batch_data = json.dumps(recommendations, default=str)
            
            contents = [
                types.Content(
                    role="user",
                    parts=[
                        types.Part.from_text(
                            text=f"University Recommendations Batch: {batch_data}"
                        )
                    ],
                ),
            ]
            
            # Generate AI response
            response = client.models.generate_content(
                model="gemini-2.0-flash", 
                config=generate_config, 
                contents=contents
            )
            
            if not response or not hasattr(response, "text") or not response.text:
                logger.warning("Empty response from AI service for batch")
                return [{"reason": [], "suggest": []} for _ in recommendations]
            
            # Parse JSON response
            parsed_response = json.loads(response.text)
            
            if not isinstance(parsed_response, list):
                logger.warning("Invalid batch response format from AI service")
                return [{"reason": [], "suggest": []} for _ in recommendations]
            
            # Validate and clean batch response
            cleaned_batch = []
            for i, item in enumerate(parsed_response):
                if i >= len(recommendations):
                    break
                    
                if not isinstance(item, dict):
                    cleaned_batch.append({"reason": [], "suggest": []})
                    continue
                
                reasons = item.get("reason", [])
                suggestions = item.get("suggest", [])
                
                # Clean and validate
                valid_reasons = [
                    reason.strip() for reason in (reasons if isinstance(reasons, list) else [])
                    if isinstance(reason, str) and reason.strip()
                ]
                
                valid_suggestions = [
                    suggestion.strip() for suggestion in (suggestions if isinstance(suggestions, list) else [])
                    if isinstance(suggestion, str) and suggestion.strip()
                ]
                
                cleaned_batch.append({
                    "reason": valid_reasons,
                    "suggest": valid_suggestions
                })
            
            # Ensure we have entries for all recommendations
            while len(cleaned_batch) < len(recommendations):
                cleaned_batch.append({"reason": [], "suggest": []})
            
            return cleaned_batch
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse AI batch response JSON: {e}")
            return [{"reason": [], "suggest": []} for _ in recommendations]
        except Exception as e:
            logger.error(f"AI batch content generation failed: {e}")
            return [{"reason": [], "suggest": []} for _ in recommendations]
    
    def _add_empty_enrichment_fields(self, recommendations: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Add empty enrichment fields to recommendations."""
        for rec in recommendations:
            rec.update({"reason": [], "suggest": []})
        return recommendations

    def _fallback_enrichment(self, recommendations: pd.DataFrame) -> List[Dict[str, Any]]:
        """Provide basic enrichment when AI is not available."""
        logger.info("Using fallback enrichment (no AI)")
        
        # Add empty reason and suggest fields
        recommendations["reason"] = [[] for _ in range(len(recommendations))]
        recommendations["suggest"] = [[] for _ in range(len(recommendations))]
        
        return _sanitize_for_json(recommendations.to_dict(orient="records"))


class MockRecommendationEnricher(RecommendationEnricher):
    """Mock enricher for testing purposes."""
    
    def enrich(self, recommendations: pd.DataFrame) -> List[Dict[str, Any]]:
        """Provide mock enrichment for testing."""
        logger.info(f"Mock enrichment for {len(recommendations)} recommendations")
        
        # Add mock reasons and suggestions
        recommendations["reason"] = [
            ["This university matches your academic profile", "Strong programs in your field of interest"]
            for _ in range(len(recommendations))
        ]
        recommendations["suggest"] = [
            ["Visit the campus if possible", "Connect with current students in your major"]
            for _ in range(len(recommendations))
        ]
        
        return _sanitize_for_json(recommendations.to_dict(orient="records"))


class NoOpRecommendationEnricher(RecommendationEnricher):
    """No-operation enricher that returns recommendations without AI enhancement."""
    
    def enrich(self, recommendations: pd.DataFrame) -> List[Dict[str, Any]]:
        """Return recommendations without enrichment."""
        logger.info(f"No-op enrichment for {len(recommendations)} recommendations")
        
        # Add empty reason and suggest fields
        recommendations["reason"] = [[] for _ in range(len(recommendations))]
        recommendations["suggest"] = [[] for _ in range(len(recommendations))]
        
        return _sanitize_for_json(recommendations.to_dict(orient="records"))