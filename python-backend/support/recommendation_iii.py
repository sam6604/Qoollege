from scipy.stats import norm
import scipy.stats as stats
from google import genai
from google.genai import types
import os
from app.api.routes.university import load_university_data
from dotenv import load_dotenv
import json

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

# @title conversion table
CONVERSION_TABLE = [
    (160, 190, 1),
    (200, 230, 2),
    (240, 270, 3),
    (280, 310, 4),
    (320, 350, 5),
    (360, 390, 6),
    (400, 430, 7),
    (440, 470, 8),
    (480, 510, 9),
    (520, 550, 10),
    (560, 590, 11),
    (600, 630, 12),
    (640, 670, 13),
    (680, 710, 14),
    (720, 750, 15),
    (760, 790, 16),
    (800, 830, 17),
    (840, 870, 18),
    (880, 910, 19),
    (920, 950, 20),
    (960, 990, 21),
    (1000, 1030, 22),
    (1040, 1070, 23),
    (1080, 1110, 24),
    (1120, 1150, 25),
    (1160, 1190, 26),
    (1200, 1230, 27),
    (1240, 1270, 28),
    (1280, 1310, 29),
    (1320, 1350, 30),
    (1360, 1390, 31),
    (1400, 1430, 32),
    (1440, 1470, 33),
    (1480, 1510, 34),
    (1520, 1560, 35),
    (1570, 1600, 36),
]
div_scores = [
    (1, 1, 90),
    (2, 1, 95),
    (3, 1, 100),
    (1, 2, 60),
    (2, 2, 65),
    (3, 2, 70),
    (1, 3, 30),
    (2, 3, 35),
    (3, 3, 40),
]


def normalize_act(act):
    """Normalize an ACT score (scale 1-36) to a percentage (0-100)."""
    return (act / 36) * 100


def normalize_gpa(gpa):
    """Normalize an ACT score (scale 1-36) to a percentage (0-100)."""
    return (gpa / 4) * 100


def convert_SAT_ACT(SAT):
    act = next((act for low, high, act in CONVERSION_TABLE if low <= SAT <= high), 0)
    return act


def gpa_ranker(x, lower_q, upper_q):
    """
    Returns the score for any GPA value x.
    - x < lower_q: 0%
    - x >= upper_q: 100%
    - In between: smoothly transitions using a smoothstep function.
    """
    if x < lower_q:
        return 0
    elif x >= upper_q:
        return 100
    else:
        # Normalize GPA between 0 and 1
        t = (x - lower_q) / (upper_q - lower_q)
        # Smoothstep function: S-shaped curve for smooth transition
        return 100 * (3 * t * t - 2 * t * t * t)


def division_checker(div):
    if "division i" in div.lower():
        return "D1"
    elif "division ii" in div:
        return "D2"
    else:
        return "D3"


def check_collegiate_match(university, student_collegiate):
    """
    Determine if the student's collegiate athletics profile matches
    any collegiate athletics offerings of the university.
    Matching requires both the division and sport (case insensitive) to be the same.
    """
    uni_athletics = university.get("athletics", {})

    scores = []
    for student_entry in student_collegiate:
        student_div = student_entry.get("div", 0)
        student_sport = student_entry.get("sport", "").lower()
        student_gender = student_entry.get("gender", "Male").lower()

        for univ_sport in uni_athletics:
            if univ_sport["gender"].lower() != student_gender:
                continue

            # Check if university sport matches student's sport preference
            if univ_sport["title"].lower() == student_sport:
                # Find matching division score from the div_scores table
                # div_scores contains tuples of (university_division, student_division, score)
                division_score = 0
                for university_division, student_division, score in div_scores:
                    if (student_division == student_div and  university_division == univ_sport["div_num"]):
                        division_score = score
                        break
                
                scores.append(division_score)

    return max(scores) if len(scores) > 0 else 0


def calculate_academic_score(SAT, ACT, GPA, testOptional=True):
    normlized_final_act = 0
    if not testOptional:
        if SAT and ACT:
            sat_act = convert_SAT_ACT(SAT)
            normlized_final_act = normalize_act(max(sat_act, ACT))
        elif SAT:
            normlized_final_act = normalize_act(convert_SAT_ACT(SAT))
        elif ACT:
            normlized_final_act = normalize_act(ACT)
        else:
            return normalize_gpa(GPA) * 0.6
        return normalize_gpa(GPA) * 0.6 + normlized_final_act * 0.4
    else:
        return normalize_gpa(GPA)


def get_perc25_from_avg(mean):
    z_max = norm.ppf(0.95)  # Z-score for 99.9th percentile
    std_dev = (4 - mean) / z_max
    return min(stats.norm.ppf(0.25, loc=mean, scale=std_dev), 4)


def get_perc75_from_avg(mean):
    z_max = norm.ppf(0.95)  # Z-score for 99.9th percentile
    std_dev = (4 - mean) / z_max
    return min(stats.norm.ppf(0.75, loc=mean, scale=std_dev), 4)

def process_stats(stats, absolute_max=1500):
    # Use provided percentiles if available.
    perc25 = stats.get("perc25")
    perc75 = stats.get("perc75")
    if perc25 is not None and perc75 is not None:
        return perc25, perc75

    # Gather core statistics.
    min_val = stats.get("min")
    max_val = stats.get("max")
    med_val = stats.get("perc50")
    avg_val = stats.get("avg")

    # If both endpoints are available, use linear interpolation.
    if min_val is not None and max_val is not None:
        if perc25 is None:
            perc25 = min_val + 0.25 * (max_val - min_val)
        if perc75 is None:
            perc75 = min_val + 0.75 * (max_val - min_val)
        return perc25, perc75

    # If one endpoint is missing but we have a median or average, estimate the missing value.
    if med_val is None:
        med_val = avg_val
    if med_val is not None:
        if min_val is None and max_val is not None:
            # Assume symmetry: median is the midpoint => min = 2 * med_val - max_val.
            min_val = 2 * med_val - max_val
        elif max_val is None and min_val is not None:
            max_val = 2 * med_val - min_val
        if min_val is not None and max_val is not None:
            if perc25 is None:
                perc25 = min_val + 0.25 * (max_val - min_val)
            if perc75 is None:
                perc75 = min_val + 0.75 * (max_val - min_val)
            return perc25, perc75

    # Fallback: use defaults when endpoints are still missing.
    if min_val is None:
        min_val = avg_val if avg_val is not None else 0
    if max_val is None:
        max_val = avg_val if avg_val is not None else absolute_max
    if med_val is None:
        med_val = (min_val + max_val) / 2

    if perc25 is None:
        perc25 = (min_val + med_val) / 2
    if perc75 is None:
        perc75 = (med_val + max_val) / 2

    return perc25, perc75

def get(student_academic, student_preference):
    similarities = []
    classes = [
        (100, 75, "Safe"),
        (75, 50, "Target"),
        (50, 25, "Reach"),
        (0, 25, "None"),
    ]
    universities = load_university_data()

    if student_preference != None:
        if 'academics' in student_preference and 'major' in student_preference['academics']:
            filtered_universities = filter_universities_by_major(universities, student_preference['academics']['major'])
        else:
            filtered_universities = universities
    else:
        filtered_universities = universities

    for university in filtered_universities:
        # if university['financialData']['inStateTuition']<=student_preference['financialData']['budget']:
        testOptional = university["admissions"]["optional"]

        student_SAT = student_academic.get("SAT", 0)
        student_ACT = student_academic.get("ACT", 0)
        student_GPA = student_academic.get("GPA", 0)

        student_score = calculate_academic_score(student_SAT, student_ACT, student_GPA, testOptional)

        startSAT, endSAT = process_stats(university["admissions"]["SAT"])
        startACT, endACT = process_stats(university["admissions"]["ACT"])
        startGPA, endGPA = process_stats(university["admissions"]["CGPA"])

        minScore = calculate_academic_score(startSAT, startACT, startGPA, testOptional)
        maxScore = calculate_academic_score(endSAT, endACT, endGPA, testOptional)

        academic_acceptance_score = gpa_ranker(student_score, minScore, maxScore)

        overall_academic_weight = 1.0
        overall_athletics_weight = 0.0
        athletics_score = 10

        if student_preference and student_preference.get("geography"):
            student_state = student_preference["geography"].get("state")
        else:
            student_state = None
        student_state = student_state.lower() if student_state else None
        university_state = university["location"]["state"].lower()

        if student_preference and student_preference.get("athletics"):
            student_collegiate = student_preference["athletics"].get("collegiate", [])
        else:
            student_collegiate = None

        if student_collegiate is not None and len(student_collegiate) > 0:
            athletics_score = check_collegiate_match(university, student_collegiate)
            overall_academic_weight = 0.4 if athletics_score > 0 else 1.0
            overall_athletics_weight = 0.6 if athletics_score > 0 else 0.0

        overall_similarity = ((overall_academic_weight * academic_acceptance_score) + (overall_athletics_weight * athletics_score))
        classification = next((cls for high, low, cls in classes if low < overall_similarity <= high), 0)
        
        if university['academics']['tuition']['in_state'] is None:
            budget_match = False
        elif not student_preference:
            budget_match = False
        elif student_preference.get('financialData', {}).get('budget') is None:
            budget_match = False
        else:
            budget_match = university['academics']['tuition']['in_state'] <= student_preference.get('financialData', {}).get('budget', 0)
        
        data = {
            "id": university["id"],
            "acceptance_rate": round(min(overall_similarity, 100), 2),
            "user_score": round(student_score, 2),
            "user_athletic_score": athletics_score,
            "classification": classification,
            "min_score": round(minScore, 2),
            "max_score": round(maxScore, 2),
            "budget_match": budget_match,
            "location_match": student_state == university_state,
        }
        similarities.append(data)

    filtered_similarities = filter_and_group_similarities(similarities)
    response = []
    for res in sorted(filtered_similarities, key=lambda x: x["acceptance_rate"], reverse=True):
        temp = get_reasons(data, university, student_preference)
        if temp is None:
            temp = {"reason": [], "suggest": []}
        res["reason"] = temp["reason"]
        res["suggest"] = temp["suggest"]
        
        university = next((uni for uni in universities if uni["id"] == res["id"]), None)
        program_titles = [program["title"] for program in university["programs"]]

        res["programs"] = get_similar_programs(program_titles, student_preference["academics"]["major"])
        if res["programs"] is None:
            res["programs"] = []

        response.append(res)

    return response

def get_similar_programs(available_program_titles, student_prefered_majors):
    sys_instruct = """
    You are a helpful assistant. You have been assigned to prepare a list of similar programs based on the given program titles and student preferred majors.
    You have to give the list of similar programs based on the given program titles and student preferred majors.
    Give the list of similar programs based on the given program titles and student preferred majors.
    Give maximum 5 programs in the list.
    """.strip()

    client = genai.Client(api_key=API_KEY)
    try:
        generate_content_config = types.GenerateContentConfig(
            system_instruction=sys_instruct,
            temperature=0.7,  # Lower temperature for more focused response
            top_p=0.95,
            top_k=40,
            max_output_tokens=8192,
            response_mime_type="application/json",
            response_schema=genai.types.Schema(
                type=genai.types.Type.OBJECT,
                properties={
                    "programs": genai.types.Schema(
                        type=genai.types.Type.ARRAY,
                        items=genai.types.Schema(
                            type=genai.types.Type.STRING,
                        ),
                    ),
                },
            ),
        )

        contents = [
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=f"""Program Titles: {json.dumps(available_program_titles)}""")],
            ),
            types.Content(
                role="model",
                parts=[types.Part.from_text(text=f"""Student Preferred Majors: {json.dumps(student_prefered_majors)}""")],
            )
        ]
        # Generate response using Gemini
        response = client.models.generate_content(
            model="gemini-2.0-flash-lite",
            config=generate_content_config,
            contents=contents
        )

        # Handle potential errors or empty responses
        if not response or not response.text:
            return []

        response = json.loads(response.text)
        return response.get("programs", [])
    except Exception as e:
        print(f"Error generating recommendation: {e}")
        return []

def get_reasons(recommendation, uni_data, student_preference):
    sys_instruct = """
    Our recommendation engine has suggested this university based on your academic and athletic scores.
    You are helpful assistant. You have been assigned to prepare reasons for the recommendation.
    Or have to give some suggestions to the student based on the recommendation.
    Give either reasons and suggestions for the recommendation.
    """.strip()

    client = genai.Client(api_key=API_KEY)
    try:
        generate_content_config = types.GenerateContentConfig(
            system_instruction=sys_instruct,
            temperature=0.7,  # Lower temperature for more focused response
            top_p=0.95,
            top_k=40,
            max_output_tokens=8192,
            response_mime_type="application/json",
            response_schema=genai.types.Schema(
                type=genai.types.Type.OBJECT,
                properties={
                    "reason": genai.types.Schema(
                        type=genai.types.Type.ARRAY,
                        items=genai.types.Schema(
                            type=genai.types.Type.STRING,
                        ),
                    ),
                    "suggest": genai.types.Schema(
                        type=genai.types.Type.ARRAY,
                        items=genai.types.Schema(
                            type=genai.types.Type.STRING,
                        ),
                    ),
                },
            ),
        )

        contents = [
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=f"""Recommendations: {json.dumps(recommendation, default=str)}""")],
            ),
            types.Content(
                role="model",
                parts=[types.Part.from_text(text=f"""University: {json.dumps(uni_data, default=str)}""")],
            ),
            types.Content(
                role="model",
                parts=[types.Part.from_text(text=f"""Student Preference: {json.dumps(student_preference, default=str)}""")],
            )
        ]
        # Generate response using Gemini
        response = client.models.generate_content(
            model="gemini-2.0-flash-lite",
            config=generate_content_config,
            contents=contents
        )

        # Handle potential errors or empty responses
        if not response or not response.text:
            return {"reason": [], "suggest": []}

        response = json.loads(response.text)
        return response

    except Exception as e:
        print(f"Error generating recommendation: {e}")
        return {"reason": [], "suggest": []}

# Filter universities based on student preference
def filter_universities_by_major(universities, majors: list[str]):
    """
    Filters universities based on student's major preferences.

    Args:
        universities (list): A list of university data dictionaries.
        majors (list): A list of majors that the student is interested in.

    Returns:
        list: A list of universities that match the student's preferences.
    """
    # Pre-process student preferences for faster comparison
    if not majors:  # Check if majors is null or empty array
        return universities  # Return all universities if majors is null or empty
    # Convert majors to lowercase for case-insensitive comparison
    major_patterns = [m.lower().replace('-', ' ') for m in majors]
    # Filter universities where any major contains one of the student's preferred majors
    filtered_universities = []

    for uni in universities:
        # Ensure CGPA dict has non-None values
        if not any(v is not None for v in uni.get('admissions', {}).get('CGPA', {}).values()):
            continue

        has_matching_program = False
        for program in uni['programs']:
            for pattern in major_patterns:
                if pattern in program['title'].lower():
                    has_matching_program = True
                    break
            if has_matching_program:
                break
        if has_matching_program:
            filtered_universities.append(uni)


    return filtered_universities

def filter_and_group_similarities(similarities):
    """
    Filters and groups similarities based on classifications.

    Args:
        similarities (list): A list of similarity dictionaries.

    Returns:
        list: A list of similarities grouped by classification.
    """
    
    if not similarities or len(similarities) == 0:
        return []
    
    total_selected = {
        "safe": [],
        "target": [],
        "reach": []
    }
    
    stop_index = min(6, len(similarities))
    index = 0
    
    # Initialize counters for each classification
    classification_counts = {
        "Safe": 0,
        "Target": 0,
        "Reach": 0
    }
    
    # First pass: Try to get at least 2 of each classification
    while index < len(similarities) and sum(classification_counts.values()) < stop_index:
        similarity = similarities[index]
        classification = similarity["classification"]
        
        if classification and classification_counts[classification] < 2:
            total_selected[classification.lower()].append(similarity)
            classification_counts[classification] += 1
        
        index += 1
    
    # Second pass: Fill remaining slots with any classification
    index = 0
    while sum(classification_counts.values()) < stop_index and index < len(similarities):
        similarity = similarities[index]
        classification = similarity["classification"]
        
        if classification and similarity not in total_selected[classification.lower()]:
            total_selected[classification.lower()].append(similarity)
            classification_counts[classification] += 1
        
        index += 1
        if index >= len(similarities):
            index = 0  # Reset index to start from beginning if needed

    return total_selected["safe"] + total_selected["target"] + total_selected["reach"]