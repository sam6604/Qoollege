---
**STATUS: SUPERSEDED**

This draft has been superseded by the V2 Lite proposal. See:
- 📄 [`EXECUTIVE_SUMMARY.md`](./EXECUTIVE_SUMMARY.md) - Quick overview
- 📄 [`RECOMMENDATION_ENGINE_V2_LITE.md`](./RECOMMENDATION_ENGINE_V2_LITE.md) - Detailed V2 Lite proposal
- 📄 [`VERSION_COMPARISON.md`](./VERSION_COMPARISON.md) - All versions compared

**Original Draft Below** (kept for reference)

---

Executive Summary

This report outlines the complete architectural blueprint for the Qoollege recommendation engine, designed to fulfill the platform's core "fit-first" philosophy. The user query specifies a system that de-emphasizes rankings in favor of a "student<>school fit" 1, while still providing a pragmatic, data-driven categorization of "Safe," "Target," and "Reach" schools. The definitions for these categories—particularly "Target" and "Reach"—require a system that not only classifies but also provides actionable, prescriptive guidance for student improvement.
To meet these dual requirements, the proposed solution is a two-stage hybrid recommendation engine:
The "Fit" Engine: A multi-criteria, content-based filtering model that first identifies a pool of schools where the student belongs. This engine calculates a Total_Fit_Score by combining a Weighted Sum Method (WSM) for student preferences with a Cosine Similarity model for academic and extracurricular interests. This "fit-first" filter ensures that all recommendations, regardless of category, align with the student's "unique story".1
The "Probability" Engine: A rule-based statistical model that categorizes the high-fit schools. This engine compares the student's academic profile (GPA, SAT/ACT) against the 25th and 75th percentile admission data of each school.2 This engine includes critical logic to handle edge cases, such as "high-stat" students applying to hyper-competitive universities 4, and a "delta" calculation to provide the actionable improvement-oriented rationale required by the query.
The final deliverable of this report is a comprehensive, meta-AI prompt (Part 5). This prompt is designed for an AI code generator, providing it with the precise data models, algorithmic logic, function definitions, and output structures necessary to write the robust, dynamic, and mission-aligned Python code for the Qoollege platform.

Part 1: The Data Foundation — Modeling the Student and the University

The engine's ability to match a student and a school is entirely dependent on the logical and comprehensive modeling of both entities. The system must be able to numerically compare a Student_Profile (a vector of preferences and statistics) against a University_Profile (a vector of attributes and thresholds).

1.1. The "Whole Person" Vector: The Student_Profile Schema

The Qoollege platform is committed to understanding the student as a "whole person," not just test scores.1 The input Student_Profile must capture this holistic view. A critical component of this schema is the inclusion of weight for preferences. A student's preferences are not monolithic; they must be able to specify what they want (e.g., "suburban") and how much it matters (e.g., "10/10 importance"). This weighting is the essential input for the Multi-Criteria Decision Making (MCDM) algorithm used in the "Fit" Engine.5
The Student_Profile will be structured as a JSON object, as defined in the table below. This structure serves as the primary input for all subsequent calculations.7
Table: Student_Profile JSON Schema
Purpose: To define the input data structure for a student user.
Key (JSON)
Type
Description
student_id
String
Unique identifier for the student.
academics
Object
Container for academic performance metrics.
academics.gpa_unweighted
Number
Student's unweighted GPA (e.g., 3.8).
academics.gpa_weighted
Number
Student's weighted GPA (e.g., 4.2).
academics.gpa_scale
Number
Scale of the GPA (e.g., 4.0 or 5.0).
academics.sat_score
Integer
Student's highest composite SAT score.
academics.act_score
Integer
Student's highest composite ACT score.
academics.class_rank_percentile
Number
Student's class rank (e.g., 95.0 for top 5%).
preferences
Object
Container for user-weighted preferences.
preferences.location
Object
value: Array (e.g., ['urban', 'suburban']), weight: Integer (1-10).
preferences.school_size
Object
value: Array (e.g., ['small', 'medium']), weight: Integer (1-10).
preferences.geography
Object
regions: Array (e.g., ['CA', 'Northeast']), weight: Integer (1-10).
preferences.public_private
Object
value: String (e.g., 'public', 'private'), weight: Integer (1-10).
preferences.demographics
Object
value: Array (e.g.,), weight: Integer (1-10).
financials
Object
Container for financial-based preferences.
financials.max_tuition_annual
Integer
Maximum annual tuition student is willing to consider.
financials.scholarship_need_priority
Integer
(1-10) Importance of scholarship matching.
interests
Object
Container for 'soft' interests for content-based matching.
interests.academic_majors
Array
(e.g.,).
interests.extracurriculars
Array
(e.g.,).
interests.interest_keywords
Array
Free-text keywords (e.g., ["AI research", "startup culture"]).


1.2. The 6,000-School Database: The University_Profile Schema

This schema defines the structure of Qoollege's 6,000-school internal database.9 It is explicitly designed to be queried against by the Student_Profile's structure. For this system to be scalable and provide real-time recommendations, the database must be pre-processed. The "academic programs" and "interests" of a university 10 cannot be stored as raw text to be analyzed at query time. Instead, an offline process (e.g., a nightly data pipeline) will be used to scrape university websites, course catalogs, and mission statements to generate numerical vectors (e.g., TF-IDF or, more advanced, sentence embeddings). These pre-computed vectors are then stored directly in the database, allowing the engine to use fast, numerical comparison (like Cosine Similarity) at the moment of recommendation.11
Table: University_Profile Database Schema
Purpose: To define the 6,000-school internal database.
Column
Type
Description
school_id
Integer (PK)
Primary Key for the university.
school_name
String
(e.g., "Example University").
attributes
JSON/Object
Container for static, categorical attributes.
attributes.location_type
String
('urban', 'suburban', 'rural').
attributes.region
String
(e.g., 'Northeast', 'CA').
attributes.school_size
String
('small', 'medium', 'large').
attributes.setting
String
('public', 'private').
attributes.demographics_tags
Array
(e.g.,).
admissions_data
JSON/Object
Container for statistical admissions data.[14, 15]
admissions_data.acceptance_rate_percent
Number
Overall acceptance rate (e.g., 15.5).
admissions_data.gpa_avg_unweighted
Number
Average unweighted GPA of admitted students.
admissions_data.gpa_25th_percentile
Number
25th percentile unweighted GPA.
admissions_data.gpa_75th_percentile
Number
75th percentile unweighted GPA.
admissions_data.sat_total_25th_percentile
Integer
25th percentile SAT score.
admissions_data.sat_total_75th_percentile
Integer
75th percentile SAT score.
admissions_data.act_composite_25th_percentile
Integer
25th percentile ACT score.
admissions_data.act_composite_75th_percentile
Integer
75th percentile ACT score.
academic_programs
JSON/Object
Container for academic and 'soft' fit data.
academic_programs.majors_list
Array
List of available majors.
academic_programs.program_feature_vector
Array[Number]
Pre-computed numerical vector for 'interest' matching.
cost_data
JSON/Object
Container for financial data.
cost_data.tuition_in_state
Integer
Annual in-state tuition.
cost_data.tuition_out_of_state
Integer
Annual out-of-state tuition.
cost_data.scholarship_match_tags
Array
Keywords for scholarship matching.


Part 2: The "Fit" Engine — A Multi-Criteria, Content-Based Filtering Model

This engine is the "heart" of the Qoollege platform, designed to execute the "fit-first" philosophy.1 Its sole purpose is to filter the 6,000 schools down to a smaller pool of candidates where the student belongs, irrespective of admissions difficulty. This approach, using a pure knowledge-based and content-based system, immediately solves the "cold-start" problem 16, as it does not rely on other user ratings and can provide recommendations to a new user instantly.17

2.1. Architecting the Fit_Score: A Hybrid WSM + Similarity Model

A single algorithm is insufficient to capture "fit." "Fit" is a combination of matching hard preferences (e.g., "I will not go to a rural school") and soft interests (e.g., "I am interested in AI and robotics").
Therefore, the Fit_Score is a composite of two distinct components:
Fit_Score_Preferences (Hard Factors): A Multi-Criteria Decision Making (MCDM) algorithm.5 The Weighted Sum Method (WSM) will be used.6 This method directly ingests the weight values from the Student_Profile to score explicit preferences.20
Fit_Score_Interests (Soft Factors): A Content-Based Filtering (CBF) model.21 This will use Cosine Similarity 11 to compare the student's interest_vector (generated from their listed majors and keywords) against the school's pre-computed program_feature_vector.13

2.2. Component 1: Fit_Score_Preferences (The WSM Calculation)

This component scores the match between the student's explicit, weighted preferences and the school's hard attributes.
Function: calculate_preference_score(student, school)
Logic:
Initialize total_score = 0 and max_possible_score = 0.
Iterate through each preference in student.preferences (e.g., location, school_size, geography).
For each preference, calculate a binary match_score (0 or 1). For example: IF school.attributes.location_type IN student.preferences.location.value, then match_score = 1, ELSE match_score = 0.
Retrieve the weight for that preference (e.g., student.preferences.location.weight).
Add to the totals: total_score += (match_score * weight) and max_possible_score += weight.
Normalize the final score: Fit_Score_Preferences = total_score / max_possible_score.
This model is simple, computationally fast, and highly explainable. The system can later show the student why a school is a good fit (e.g., "Matches your 10/10 location preference and 8/10 size preference").

2.3. Component 2: Fit_Score_Interests (The Cosine Similarity Calculation)

This component scores the "vibe" and "interest" match, moving beyond simple keyword matching to find semantically similar concepts.
Function: calculate_interest_score(student, school)
Logic:
Student Vector Generation (Query Time): Concatenate all strings from student.interests (academic_majors, extracurriculars, interest_keywords). This text block is fed into a pre-trained embedding model (e.g., sentence-BERT) to generate a student_interest_vector.
School Vector Retrieval (DB Retrieval): Retrieve the pre-computed school.academic_programs.program_feature_vector from the database.
Calculation: Fit_Score_Interests = cosine_similarity(student_interest_vector, program_feature_vector).
This calculation 13 allows the engine to discover non-obvious matches. A student who lists "AI, machine learning" can be matched to a university whose program vector is high in "robotics," "data science," and "computer vision," even if the student never used those exact words. This is how the engine understands the "whole person".1

2.4. Final Fit_Score Aggregation

These two scores are combined into a single, sortable Total_Fit_Score using a weighted average.
Function: calculate_total_fit_score(student, school)
Logic:
score_pref = calculate_preference_score(student, school)
score_int = calculate_interest_score(student, school)
Total_Fit_Score = (0.6 * score_pref) + (0.4 * score_int)
This 60/40 weighting is a tunable hyperparameter. The initial weighting prioritizes the student's explicitly stated preferences 5 over their implicitly derived interests, but this can be adjusted as the product evolves. This weighted aggregation 6 provides the single metric that will be used to rank all "fit-first" recommendations.

Part 3: The "Probability" Engine — Computational Modeling of Safe, Target, and Reach

This engine provides the pragmatic, statistical categorization mandated by the user query. It only operates on schools that have already passed a minimum Total_Fit_Score threshold (e.g., > 0.7) from Part 2.

3.1. Translating Business Logic to Statistical Rules

The research provides a clear consensus for defining "Safe," "Target," and "Reach." These categories are a direct function of comparing a student's academic statistics (GPA, SAT/ACT) against a school's 25th-75th percentile range for admitted students.2
To simplify this comparison, the system will first convert a student's GPA and SAT/ACT scores into a single Student_Academic_Index (e.g., by converting each to a national percentile and averaging). It will do the same for the school's 25th and 75th percentile data, creating a School_Index_25th and School_Index_75th.
Table: Computational Logic for Admission Tiers
Purpose: To define the core logic for the probability engine.

Category
Primary Rule (Student_Index vs. School_Index)
Secondary Rule (School's Overall Acceptance Rate)
Safe
Student_Index > School_Index_75th 2
AND School_Acceptance_Rate > 30%
Target
School_Index_25th <= Student_Index <= School_Index_75th [2]
AND School_Acceptance_Rate > 15%
Reach
Student_Index < School_Index_25th [3]
OR School_Acceptance_Rate <= 15%


3.2. Critical Edge Case: The "Harvard is not a Safe School" Problem

The logic table above contains a critical, non-obvious solution to a common flaw in recommendation systems. The definitions of "Safe," "Target," and "Reach" can break down for "high-stat" students.4
Consider the following:
A student with a 4.0 GPA and 1600 SAT applies to Harvard.
Harvard's 75th percentile SAT is 1570, and its acceptance rate is 3.61%.14
A simple percentile rule (Student_Index > School_Index_75th) would incorrectly categorize Harvard as a "Safe" school for this student.
This is dangerously false. Such schools are considered "reach schools for virtually all applicants".22
The Solution: The Secondary Rule for the "Reach" category acts as a holistic override. The OR School_Acceptance_Rate <= 15% condition forces any school with an acceptance rate below 15% (e.g., Caltech, Stanford, Harvard 14) into the "Reach" category, regardless of how qualified the student is. This single line of logic 22 correctly handles the "high-stat" student dilemma 4 and ensures the system's recommendations are responsible and trustworthy.

3.3. Architecting the "Delta" Calculation for "Target" and "Reach"

The user's definitions for "Target" ("if the kid improves certain criteria") and "Reach" ("if they increase their grades significantly") imply a prescriptive function. The engine must quantify this "delta" to provide the "clarity" and "personalized guidance" Qoollege promises.1
Function: get_recommendation_rationale(student, school, category)
Logic: This function is called after a school is categorized. It calculates the statistical gap.
If category == "Target":
gpa_delta = school.admissions_data.gpa_75th_percentile - student.academics.gpa_unweighted
sat_delta = school.admissions_data.sat_total_75th_percentile - student.academics.sat_score
Return Object: {"rationale": "This is a Target school. To become a 'Safe' applicant, you would need to improve your GPA by {gpa_delta} points or your SAT by {sat_delta} points to be in the top 25% of admitted students."}
If category == "Reach":
gpa_delta = school.admissions_data.gpa_25th_percentile - student.academics.gpa_unweighted
sat_delta = school.admissions_data.sat_total_25th_percentile - student.academics.sat_score
Return Object: {"rationale": "This is a Reach school. To become a 'Target' applicant, you would need to improve your GPA by {gpa_delta} points or your SAT by {sat_delta} points to be in the average range (25th percentile) of admitted students."}
If category == "Safe":
Return Object: {"rationale": "This is a Safe school. Your academic profile (GPA/SAT) is already above the 75th percentile for admitted students."}

Part 4: The Recommendation Pipeline — A Two-Stage System for Robust Matching

This pipeline integrates the "Fit" (Part 2) and "Probability" (Part 3) engines into a single, cohesive system that produces the final 2-2-2 recommendation list.

4.1. Stage 1: The "Fit-First" Filter (The "Long List")

Input: A single Student_Profile object.
Process: Iterate through all 6,000 University_Profile records in the database.
Calculation: For each school, calculate its Total_Fit_Score (using the WSM + Cosine Similarity model from Part 2).
Hard Filter: Discard any school with Total_Fit_Score < 0.6 (a tunable threshold) and any school that fails a hard financial cut (e.g., school.cost_data.tuition_out_of_state > student.financials.max_tuition).
Output: A "long list" of N schools (e.g., 100-300 schools) that are a good fit for the student, sorted by Total_Fit_Score (descending).
This two-stage process is computationally efficient. The more complex "Probability" logic is only run on this much smaller "long list," not the full 6,000-school database.

4.2. Stage 2: The "Probability" Categorizer (The "Short List Bins")

Input: The "long list" of N high-fit schools.
Process: Iterate through this "long list."
Calculation: For each high-fit school, run the calculate_probability_category() function (from Part 3.1) to classify it as "Safe," "Target," or "Reach."
Data Structure: As schools are categorized, they are placed into three separate lists (or "bins"): safe_bin, target_bin, and reach_bin. Each bin maintains its sort order based on Total_Fit_Score.
Output: Three lists of high-fit schools, categorized by admissions probability.

4.3. Stage 3: The Final 2-2-2 Selection and Output Generation

Input: The three categorized bins from Stage 2.
Process:
Select the Top 2 schools from safe_bin (based on highest Total_Fit_Score).
Select the Top 2 schools from target_bin (based on highest Total_Fit_Score).
Select the Top 2 schools from reach_bin (based on highest Total_Fit_Score).
Edge Case Handling: If a bin has fewer than 2 schools (e.g., a high-stat student has no "Safe" schools that are also a good fit), the system will have a fallback logic. If safe_bin has 1 school, the system will take 3 from target_bin and 2 from reach_bin (or 2-3-1). The priority is always to return 6 total recommendations that are the best fit. The 2-2-2 structure is the goal, but Total_Fit_Score is the primary sorting metric.
Final Output Generation: For each of the 6 selected schools, the system calls the get_recommendation_rationale() function (from Part 3.3) to generate the prescriptive "delta" text.
Output: A single JSON array of 6 objects, as specified in the prompt.