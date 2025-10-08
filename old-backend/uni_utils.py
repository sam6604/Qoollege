import glob
import json
import os
import uuid
import numpy as np

from app.core.logging import get_logger

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.constants.user_role import UserRole as UserRoleConstants
from app.models.university import (
    Athletics,
    Extracurricular,
    Program,
    Source,
    University,
)
from app.models.user import User
from app.models.user_role import UserRole

logger = get_logger("uni_utils")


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

    user = (
        session.query(User)
        .join(UserRole, User.id == UserRole.user_id)
        .filter(UserRole.role == UserRoleConstants.SUPERUSER)
        .first()
    )

    for json_file in json_files:
        with open(json_file) as file:
            uni_data = json.load(file)

        new_uni_name = uni_data["name"]
        new_uni_id = uni_data["s_card_id"]

        if new_uni_id in ids:
            logger.debug("University already exists, skipping", name=new_uni_name)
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
            # school_size=uni_data["academics"].get("school_size"),
            school_size=np.random.randint(1200, 60000),
            campus_setting=np.random.choice(["Urban", "Rural", "Suburban"]),
            common_app_url=uni_data["academics"]["application_methods"].get(
                "common_url"
            ),
            institution_url=uni_data["academics"]["application_methods"].get("ins_url"),
            admission_rate=uni_data["academics"]["admission_rate"],
            graduation_rate=uni_data["academics"]["graduation_rate"],
            sat_optional=uni_data["admissions"]["optional"],
            sat_min=uni_data["admissions"].get("SAT", {}).get("min"),
            sat_avg=uni_data["admissions"].get("SAT", {}).get("avg"),
            sat_perc25=uni_data["admissions"].get("SAT", {}).get("perc25"),
            sat_perc50=uni_data["admissions"].get("SAT", {}).get("perc50"),
            sat_perc75=uni_data["admissions"].get("SAT", {}).get("perc75"),
            act_min=uni_data["admissions"].get("ACT", {}).get("min"),
            act_avg=uni_data["admissions"].get("ACT", {}).get("avg"),
            act_perc25=uni_data["admissions"].get("ACT", {}).get("perc25"),
            act_perc50=uni_data["admissions"].get("ACT", {}).get("perc50"),
            act_perc75=uni_data["admissions"].get("ACT", {}).get("perc75"),
            cgpa_min=uni_data["admissions"].get("CGPA", {}).get("min"),
            cgpa_avg=uni_data["admissions"].get("CGPA", {}).get("avg"),
            cgpa_perc25=uni_data["admissions"].get("CGPA", {}).get("perc25"),
            cgpa_perc50=uni_data["admissions"].get("CGPA", {}).get("perc50"),
            cgpa_perc75=uni_data["admissions"].get("CGPA", {}).get("perc75"),
            created_by=user.id,
            updated_by=None,
        )
        session.add(university)
        session.flush()  # Ensure university ID is generated

        # Prepare programs, athletics, and extracurriculars for bulk insert
        if "programs" not in uni_data:
            uni_data["programs"] = []
        for program in uni_data["programs"]:
            db_program = Program(
                university_id=university.id,
                title=program["title"],
                cip_code=program.get("cip_code", 0),
                level=program["level"],
                duration=program.get("duration"),
                credits=program.get("credits")
            )
            if "id" in program and program["id"] is not None:
                db_program.id = uuid.UUID(program["id"])
            programs_to_add.append(db_program)


        if "athletics" not in uni_data:
            uni_data["athletics"] = []
        for athletic in uni_data["athletics"]:
            if athletic is None or "title" not in athletic or athletic["title"] is None:
                continue
            db_athletic = Athletics(
                university_id=university.id,
                title=athletic.get("title", ""),
                gender=athletic.get("gender", ""),
                division=athletic.get("division", ""),
                # div_num=athletic.get("div_num", 0)
            )
            athletics_to_add.append(db_athletic)

        if "extracurriculars" not in uni_data:
            uni_data["extracurriculars"] = []
        for extracurricular in uni_data["extracurriculars"]:
            if (
                extracurricular is not None
                and "title" in extracurricular
                and extracurricular["title"] is not None
            ):
                db_extracurricular = Extracurricular(
                    university_id=university.id,
                    title=extracurricular.get("title", ""),
                )
                extracurriculars_to_add.append(db_extracurricular)

        for source in uni_data["sources"]:
            db_source = Source(
                university_id=university.id,
                source=uni_data["sources"].get(source, None),
                field=source,
            )
            sources_to_add.append(db_source)

        # Bulk insert programs, athletics, and extracurriculars
        session.bulk_save_objects(programs_to_add)
        session.bulk_save_objects(athletics_to_add)
        session.bulk_save_objects(extracurriculars_to_add)
        session.bulk_save_objects(sources_to_add)

    session.commit()
    logger.info("Database seeded successfully")
    session.close()



def transform_university_data(university_data):
    response = []
    for uni in university_data:
        university = {
            "id": str(uni.id) if hasattr(uni, 'id') else None,
            "version": uni.version if hasattr(uni, 'version') else None,
            "s_card_id": uni.s_card_id if hasattr(uni, 's_card_id') else None,
            "name": uni.name if hasattr(uni, 'name') else None,
            "website": uni.website if hasattr(uni, 'website') else None,
            "status": uni.status if hasattr(uni, 'status') else None,
            "campus_setting": uni.campus_setting if hasattr(uni, 'campus_setting') else None,
            "school_size": uni.school_size if hasattr(uni, 'school_size') else None,
            "is_rigor": uni.is_rigor if hasattr(uni, "is_rigor") else None,
            "university_group": uni.university_group if hasattr(uni, 'university_group') else None,
            "contact": {
                "phone": uni.contact_phone if hasattr(uni, "contact_phone") else "",
                "email": uni.contact_email if hasattr(uni, "contact_email") else "",
            },
            "media": {
                "logo_url": uni.logo_url if hasattr(uni, "logo_url") else "",
                "banner_image_url": uni.banner_image_url
                if hasattr(uni, "banner_image_url")
                else "",
            },
            "location": {
                "city": uni.city if hasattr(uni, "city") else "",
                "state": uni.state if hasattr(uni, "state") else "",
                "region": uni.region if hasattr(uni, "region") else "",
                "division": uni.division if hasattr(uni, "division") else "",
                "address": uni.address if hasattr(uni, "address") else "",
                "latitude": uni.latitude if hasattr(uni, "latitude") else 0.0,
                "longitude": uni.longitude if hasattr(uni, "longitude") else 0.0,
            },
            "academics": {
                "ownership": uni.ownership if hasattr(uni, "ownership") else "",
                "application_methods": {
                    "common_app_url": uni.common_app_url
                    if hasattr(uni, "common_app_url")
                    else "",
                    "institution_url": uni.institution_url
                    if hasattr(uni, "institution_url")
                    else "",
                },
                "deadline": {
                    "early_action": uni.early_action_deadline
                    if hasattr(uni, "early_action_deadline")
                    else "",
                    "regular": uni.regular_deadline
                    if hasattr(uni, "regular_deadline")
                    else "",
                    "transfer": uni.transfer_deadline
                    if hasattr(uni, "transfer_deadline")
                    else "",
                },
                "admission_rate": uni.admission_rate
                if hasattr(uni, "admission_rate")
                else None,
                "graduation_rate": uni.graduation_rate
                if hasattr(uni, "graduation_rate")
                else None,
            },
            "admissions": {
                "optional": uni.sat_optional if hasattr(uni, "sat_optional") else True,
                "SAT": {
                    "min": uni.sat_min if hasattr(uni, "sat_min") else 0,
                    "avg": uni.sat_avg if hasattr(uni, "sat_avg") else 0,
                    "perc25": uni.sat_perc25 if hasattr(uni, "sat_perc25") else 0,
                    "perc50": uni.sat_perc50 if hasattr(uni, "sat_perc50") else 0,
                    "perc75": uni.sat_perc75 if hasattr(uni, "sat_perc75") else 0,
                },
                "ACT": {
                    "min": uni.act_min if hasattr(uni, "act_min") else 0,
                    "avg": uni.act_avg if hasattr(uni, "act_avg") else 0,
                    "perc25": uni.act_perc25 if hasattr(uni, "act_perc25") else 0,
                    "perc50": uni.act_perc50 if hasattr(uni, "act_perc50") else 0,
                    "perc75": uni.act_perc75 if hasattr(uni, "act_perc75") else 0,
                },
                "CGPA": {
                    "min": uni.cgpa_min if hasattr(uni, "cgpa_min") else 0.0,
                    "avg": uni.cgpa_avg if hasattr(uni, "cgpa_avg") else 0.0,
                    "perc25": uni.cgpa_perc25 if hasattr(uni, "cgpa_perc25") else 0.0,
                    "perc50": uni.cgpa_perc50 if hasattr(uni, "cgpa_perc50") else 0.0,
                    "perc75": uni.cgpa_perc75 if hasattr(uni, "cgpa_perc75") else 0.0,
                }
            },
            "programs": [],
            "athletics": [],
            "extracurriculars": [],
        }

        if hasattr(uni, "programs"):
            for program in uni.programs:
                university["programs"].append(
                    {
                        "id": str(program.id) if hasattr(program, "id") else None,
                        "title": program.title if hasattr(program, "title") else "",
                        "cip_code": program.cip_code
                        if hasattr(program, "cip_code")
                        else 0,
                        "level": program.level if hasattr(program, "level") else 0,
                        "duration": program.duration
                        if hasattr(program, "duration")
                        else "",
                        "credits": program.credits
                        if hasattr(program, "credits")
                        else 0,
                        "pricing_type": program.pricing_type
                        if hasattr(program, "pricing_type")
                        else "UNKNOWN",
                        "flat_fee_in_state": program.flat_fee_in_state
                        if hasattr(program, "flat_fee_in_state")
                        else None,
                        "flat_fee_out_of_state": program.flat_fee_out_of_state
                        if hasattr(program, "flat_fee_out_of_state")
                        else None,
                    }
                )

        if hasattr(uni, "athletics"):
            for athletic in uni.athletics:
                university["athletics"].append(
                    {
                        "id": str(athletic.id) if hasattr(athletic, "id") else None,
                        "title": athletic.title if hasattr(athletic, "title") else "",
                        "gender": athletic.gender
                        if hasattr(athletic, "gender")
                        else "",
                        "division": athletic.division
                        if hasattr(athletic, "division")
                        else "",
                        # "div_num": athletic.div_num if hasattr(athletic, 'div_num') else 0,
                    }
                )

        if hasattr(uni, "extracurriculars"):
            for extracurricular in uni.extracurriculars:
                university["extracurriculars"].append(
                    {
                        "id": str(extracurricular.id)
                        if hasattr(extracurricular, "id")
                        else None,
                        "title": extracurricular.title
                        if hasattr(extracurricular, "title")
                        else "",
                    }
                )
        response.append(university)

    return response
