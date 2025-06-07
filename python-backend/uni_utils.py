import glob
import json
import os
import uuid

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.user_role import UserRole
from app.models.university import Source, University, Program, Athletics, Extracurricular
from app.models.user import User
from app.models.sat_question import SATQuestion

def seed_database(session: Session):
    """Seed the database with initial data"""

    init_folder = os.path.join("app", "data", "init")
    json_files = glob.glob(os.path.join(init_folder, "*.json"))
    
    # Check if the database is empty
    result = session.execute(text("SELECT s_card_id FROM universities")).all()

    # Delete universities with DRAFT status
    # delete_result = session.execute(text("DELETE FROM universities WHERE status = 'DRAFT' and assigned_to is null"))
    # session.commit()
    # print(f"Deleted {delete_result.rowcount} universities with DRAFT status")

    ids = [int(uni[0]) for uni in result]

    user = session.query(User).join(UserRole, User.id == UserRole.user_id).filter(UserRole.role == "SUPERUSER").first()

    for json_file in json_files:
        with open(json_file, "r") as file:
            uni_data = json.load(file)

        new_uni_name = uni_data["name"]
        new_uni_id = uni_data["s_card_id"]

        if new_uni_id in ids:
            print(f"University {new_uni_name} already exists in the database. Skipping...")
            continue

        programs_to_add = []
        athletics_to_add = []
        extracurriculars_to_add = []
        sources_to_add = []

        university = University(
            id=uni_data["id"],
            version=uni_data["version"],
            s_card_id=uni_data["s_card_id"],
            name=uni_data["name"],
            description=uni_data["description"],
            website=uni_data["website"],
            contact_phone=uni_data["contact"].get("phone", ""),
            contact_email=uni_data["contact"].get("email", ""),
            logo_url=uni_data["media"].get("logo_url"),
            banner_image_url=uni_data["media"].get("banner_image_url"),
            latitude=uni_data["location"]["latitude"],
            longitude=uni_data["location"]["longitude"],
            address=uni_data["location"]["address"],
            city=uni_data["location"]["city"],
            state=uni_data["location"]["state"],
            region=uni_data["location"]["region"],
            division=uni_data["location"]["division"],
            early_action_deadline=uni_data.get("deadline", {}).get("early_action"),
            regular_deadline=uni_data.get("deadline", {}).get("regular"),
            transfer_deadline=uni_data.get("deadline", {}).get("transfer"),
            ownership=uni_data["academics"]["ownership"],
            tuition_in_state=uni_data["academics"].get("tuition", {}).get("in_state"),
            tuition_out_of_state=uni_data["academics"].get("tuition", {}).get("out_of_state"),
            common_app_url=uni_data["academics"]["application_methods"].get("common_url"),
            institution_url=uni_data["academics"]["application_methods"].get("ins_url"),
            admission_rate=uni_data["academics"]["admission_rate"],
            graduation_rate=uni_data["academics"]["graduation_rate"],
            sat_optional=uni_data["admissions"]["optional"],
            sat_min=uni_data["admissions"].get("SAT", {}).get("min"),
            sat_max=uni_data["admissions"].get("SAT", {}).get("max"),
            sat_avg=uni_data["admissions"].get("SAT", {}).get("avg"),
            sat_perc25=uni_data["admissions"].get("SAT", {}).get("perc25"),
            sat_perc50=uni_data["admissions"].get("SAT", {}).get("perc50"),
            sat_perc75=uni_data["admissions"].get("SAT", {}).get("perc75"),
            act_min=uni_data["admissions"].get("ACT", {}).get("min"),
            act_max=uni_data["admissions"].get("ACT", {}).get("max"),
            act_avg=uni_data["admissions"].get("ACT", {}).get("avg"),
            act_perc25=uni_data["admissions"].get("ACT", {}).get("perc25"),
            act_perc50=uni_data["admissions"].get("ACT", {}).get("perc50"),
            act_perc75=uni_data["admissions"].get("ACT", {}).get("perc75"),
            cgpa_min=uni_data["admissions"].get("CGPA", {}).get("min"),
            cgpa_max=uni_data["admissions"].get("CGPA", {}).get("max"),
            cgpa_avg=uni_data["admissions"].get("CGPA", {}).get("avg"),
            cgpa_perc25=uni_data["admissions"].get("CGPA", {}).get("perc25"),
            cgpa_perc50=uni_data["admissions"].get("CGPA", {}).get("perc50"),
            cgpa_perc75=uni_data["admissions"].get("CGPA", {}).get("perc75"),
            weighted_CGPA_min=uni_data["admissions"].get("weighted_CGPA", {}).get("min"),
            weighted_CGPA_max=uni_data["admissions"].get("weighted_CGPA", {}).get("max"),
            weighted_CGPA_avg=uni_data["admissions"].get("weighted_CGPA", {}).get("avg"),
            weighted_CGPA_perc25=uni_data["admissions"].get("weighted_CGPA", {}).get("perc25"),
            weighted_CGPA_perc50=uni_data["admissions"].get("weighted_CGPA", {}).get("perc50"),
            weighted_CGPA_perc75=uni_data["admissions"].get("weighted_CGPA", {}).get("perc75"),
            created_by=user.id,
            updated_by=None
            
        )
        session.add(university)
        session.flush()  # Ensure university ID is generated

        # Prepare programs, athletics, and extracurriculars for bulk insert
        for program in uni_data["programs"]:
            db_program = Program(
                university_id=university.id,
                title=program["title"],
                designation=program["designation"],
                level=program["level"],
                duration=program.get("duration"),
                credits=program.get("credits"),
                cost_per_credit_in_state=program["cost_per_credit"].get("in_state"),
                cost_per_credit_out_of_state=program["cost_per_credit"].get("out_of_state")
            )
            if program["id"] is not None:
                db_program.id = uuid.UUID(program["id"])
            programs_to_add.append(db_program)

        # Initialize cost_per_credit fields for the university
        uni_cost_per_credit_in_state = None
        uni_cost_per_credit_out_of_state = None

        # Iterate through programs to find the first non-null cost_per_credit values
        for prog in programs_to_add:
            if prog.cost_per_credit_in_state is not None:
                uni_cost_per_credit_in_state = prog.cost_per_credit_in_state
                # Found the first non-null in-state cost, can break if only looking for first
                # or continue if looking for the last non-null, or other logic
            if prog.cost_per_credit_out_of_state is not None:
                uni_cost_per_credit_out_of_state = prog.cost_per_credit_out_of_state
                # Found the first non-null out-of-state cost
            # If both are found, you can break early (optional, depends on exact requirement)
            if uni_cost_per_credit_in_state is not None and uni_cost_per_credit_out_of_state is not None:
                # This logic is for first one found, if user wants last then remove this break
                break 
        
        # Assign the found values to the university object
        # These lines will likely cause an error if the columns don't exist in the DB
        university.cost_per_credit_in_state = uni_cost_per_credit_in_state
        university.cost_per_credit_out_of_state = uni_cost_per_credit_out_of_state
        
        for athletic in uni_data["athletics"]:
            db_athletic = Athletics(
                university_id=university.id,
                title=athletic.get("title", ""),
                gender=athletic.get("gender", ""),
                division=athletic.get("division", ""),
                div_num=athletic.get("div_num", 0)
            )
            athletics_to_add.append(db_athletic)

        for extracurricular in uni_data["extracurriculars"]:
            db_extracurricular = Extracurricular(
                university_id=university.id,
                title=extracurricular.get("title", ""),
                type=extracurricular.get("type", "")
            )
            extracurriculars_to_add.append(db_extracurricular)

        for source in uni_data["sources"]:
            db_source = Source(
                university_id=university.id,
                source=uni_data["sources"].get(source, None),
                field=source
            )
            sources_to_add.append(db_source)


        # Bulk insert programs, athletics, and extracurriculars
        session.bulk_save_objects(programs_to_add)
        session.bulk_save_objects(athletics_to_add)
        session.bulk_save_objects(extracurriculars_to_add)
        session.bulk_save_objects(sources_to_add)

    session.commit()
    print("Database seeded successfully")
    session.close()
            
def transform_university_data(university_data):
    response = []
    for uni in university_data:
        university = {
            "id": str(uni.id) if hasattr(uni, 'id') else None,
            "version": uni.version if hasattr(uni, 'version') else None,
            "s_card_id": uni.s_card_id if hasattr(uni, 's_card_id') else None,
            "name": uni.name if hasattr(uni, 'name') else None,
            "description": uni.description if hasattr(uni, 'description') else None,
            "website": uni.website if hasattr(uni, 'website') else None,
            "status": uni.status if hasattr(uni, 'status') else None,
            "contact": {
                "phone": uni.contact_phone if hasattr(uni, 'contact_phone') else "",
                "email": uni.contact_email if hasattr(uni, 'contact_email') else "",
            },
            "media": {
                "logo_url": uni.logo_url if hasattr(uni, 'logo_url') else "",
                "banner_image_url": uni.banner_image_url if hasattr(uni, 'banner_image_url') else "",
            },
            "location": {
                "city": uni.city if hasattr(uni, 'city') else "",
                "state": uni.state if hasattr(uni, 'state') else "",
                "region": uni.region if hasattr(uni, 'region') else "",
                "division": uni.division if hasattr(uni, 'division') else "",
                "address": uni.address if hasattr(uni, 'address') else "",
                "latitude": uni.latitude if hasattr(uni, 'latitude') else 0.0,
                "longitude": uni.longitude if hasattr(uni, 'longitude') else 0.0,
            },
            "academics": {
                "ownership": uni.ownership if hasattr(uni, 'ownership') else "",
                "tuition": {
                    "in_state": uni.tuition_in_state if hasattr(uni, 'tuition_in_state') else 0,
                    "out_of_state": uni.tuition_out_of_state if hasattr(uni, 'tuition_out_of_state') else 0,
                },
                "application_methods": {
                    "common_app_url": uni.common_app_url if hasattr(uni, 'common_app_url') else "",
                    "institution_url": uni.institution_url if hasattr(uni, 'institution_url') else "",
                },
                "deadline": {
                    "early_action": uni.early_action_deadline if hasattr(uni, 'early_action_deadline') else "",
                    "regular": uni.regular_deadline if hasattr(uni, 'regular_deadline') else "",
                    "transfer": uni.transfer_deadline if hasattr(uni, 'transfer_deadline') else "",
                },
                "admission_rate": uni.admission_rate if hasattr(uni, 'admission_rate') else 0.0,
                "graduation_rate": uni.graduation_rate if hasattr(uni, 'graduation_rate') else 0.0,
                "cost_per_credit": {
                    "in_state": uni.cost_per_credit_in_state if hasattr(uni, 'cost_per_credit_in_state') else 0,
                    "out_of_state": uni.cost_per_credit_out_of_state if hasattr(uni, 'cost_per_credit_out_of_state') else 0,
                },
            },
            "admissions": {
                "optional": uni.sat_optional if hasattr(uni, 'sat_optional') else True,
                "SAT": {
                    "min": uni.sat_min if hasattr(uni, 'sat_min') else 0,
                    "max": uni.sat_max if hasattr(uni, 'sat_max') else 1600,
                    "avg": uni.sat_avg if hasattr(uni, 'sat_avg') else 0,
                    "perc25": uni.sat_perc25 if hasattr(uni, 'sat_perc25') else 0,
                    "perc50": uni.sat_perc50 if hasattr(uni, 'sat_perc50') else 0,
                    "perc75": uni.sat_perc75 if hasattr(uni, 'sat_perc75') else 0,
                },
                "ACT": {
                    "min": uni.act_min if hasattr(uni, 'act_min') else 0,
                    "max": uni.act_max if hasattr(uni, 'act_max') else 36,
                    "avg": uni.act_avg if hasattr(uni, 'act_avg') else 0,
                    "perc25": uni.act_perc25 if hasattr(uni, 'act_perc25') else 0,
                    "perc50": uni.act_perc50 if hasattr(uni, 'act_perc50') else 0,
                    "perc75": uni.act_perc75 if hasattr(uni, 'act_perc75') else 0,
                },
                "CGPA": {
                    "min": uni.cgpa_min if hasattr(uni, 'cgpa_min') else 0.0,
                    "max": uni.cgpa_max if hasattr(uni, 'cgpa_max') else 4.0,
                    "avg": uni.cgpa_avg if hasattr(uni, 'cgpa_avg') else 0.0,
                    "perc25": uni.cgpa_perc25 if hasattr(uni, 'cgpa_perc25') else 0.0,
                    "perc50": uni.cgpa_perc50 if hasattr(uni, 'cgpa_perc50') else 0.0,
                    "perc75": uni.cgpa_perc75 if hasattr(uni, 'cgpa_perc75') else 0.0,
                },
                "weighted_CGPA": {
                    "min": uni.weighted_CGPA_min if hasattr(uni, 'weighted_CGPA_min') else 0.0,
                    "max": uni.weighted_CGPA_max if hasattr(uni, 'weighted_CGPA_max') else 4.0,
                    "avg": uni.weighted_CGPA_avg if hasattr(uni, 'weighted_CGPA_avg') else 0.0,
                    "perc25": uni.weighted_CGPA_perc25 if hasattr(uni, 'weighted_CGPA_perc25') else 0.0,
                    "perc50": uni.weighted_CGPA_perc50 if hasattr(uni, 'weighted_CGPA_perc50') else 0.0,
                    "perc75": uni.weighted_CGPA_perc75 if hasattr(uni, 'weighted_CGPA_perc75') else 0.0,
                },
            },
            "programs": [],
            "athletics": [],
            "extracurriculars": [],
        }
        
        if hasattr(uni, 'programs'):
            for program in uni.programs:
                university["programs"].append({
                    "id": str(program.id) if hasattr(program, 'id') else None,
                    "title": program.title if hasattr(program, 'title') else "",
                    "designation": program.designation if hasattr(program, 'designation') else "",
                    "level": program.level if hasattr(program, 'level') else 0,
                    "duration": program.duration if hasattr(program, 'duration') else "",
                    "credits": program.credits if hasattr(program, 'credits') else 0,
                    "cost_per_credit": {
                        "in_state": program.cost_per_credit_in_state if hasattr(program, 'cost_per_credit_in_state') else 0,
                        "out_of_state": program.cost_per_credit_out_of_state if hasattr(program, 'cost_per_credit_out_of_state') else 0,
                    }
                })
        
        if hasattr(uni, 'athletics'):
            for athletic in uni.athletics:
                university["athletics"].append({
                    "id": str(athletic.id) if hasattr(athletic, 'id') else None,
                    "title": athletic.title if hasattr(athletic, 'title') else "",
                    "gender": athletic.gender if hasattr(athletic, 'gender') else "",
                    "division": athletic.division if hasattr(athletic, 'division') else "",
                    "div_num": athletic.div_num if hasattr(athletic, 'div_num') else 0,
                })
        
        if hasattr(uni, 'extracurriculars'):
            for extracurricular in uni.extracurriculars:
                university["extracurriculars"].append({
                    "id": str(extracurricular.id) if hasattr(extracurricular, 'id') else None,
                    "title": extracurricular.title if hasattr(extracurricular, 'title') else "",
                    "type": extracurricular.type if hasattr(extracurricular, 'type') else "",
                })
        response.append(university)
    
    return response

def seed_sat_questions(session: Session):
    """Seed the database with SAT questions"""
    init_folder = os.path.join("app", "data")
    json_files = glob.glob(os.path.join(init_folder, "sat_questions.json"))
    
    # Grab all the questions from the database
    questions = session.query(SATQuestion).all()
    
    for json_file in json_files:
        with open(json_file, "r") as file:
            print("Loading SAT questions from ", json_file)
            sat_data = json.load(file)
            for question in sat_data:
                if any(q.question_text == question["question_text"] for q in questions):
                    print("Question already exists in the database. Skipping... ", question["question_text"])
                    continue
                db_question = SATQuestion(
                    question_text=question["question_text"],
                    correct_options=question["correct_options"],
                    options=question["options"],
                    difficulty=question["difficulty"],
                    question_type=question["question_type"],
                    grade=question["grade"],
                    created_by=None,
                    updated_by=None
                )
                session.add(db_question)
                
    session.commit()
    print("SAT questions seeded successfully")
    session.close()
            
