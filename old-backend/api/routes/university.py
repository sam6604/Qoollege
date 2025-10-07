import json
import uuid
from datetime import datetime, timezone
from typing import Any, List, Literal, Optional


from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from pydantic import ValidationError
from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlmodel import select

from app.api.deps import get_current_user, get_db
from app.core.logging import get_logger
from app.constants.university_status import UniversityStatus
from app.constants.user_role import UserRole
from app.core.db import engine
from app.models.university import (
    Athletics,
    Extracurricular,
    Program,
    Source,
    University,
    UniversityCreate,
    UniversityUpdate,
    UniversityExtraData,
)
from app.models.user import User
from app.models.piq_essay import PIQ, PIQSubmission, UserContextQNA
from app.uni_utils import transform_university_data

_university_data = None
SPORTS_JSON_FILE_PATH = "app/data/sports.json"

router = APIRouter(prefix="/university", tags=["University"])
logger = get_logger("university_routes")


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_university(
    university: UniversityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if UserRole.STAFF not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="You are not authorized to create a university"
        )

    university.created_by = current_user.id
    university.status = UniversityStatus.DRAFT
    # Create university (exclude id to let database auto-generate)
    db_university = University(
        **university.model_dump(exclude={"id", "programs", "athletics", "extracurriculars"})
    )
    db.add(db_university)
    db.commit()
    db.refresh(db_university)

    # Create programs
    for program in university.programs:
        db_program = Program(**program.model_dump(), university_id=db_university.id)
        db.add(db_program)

    # Create athletics
    for athletic in university.athletics:
        db_athletic = Athletics(**athletic.model_dump(), university_id=db_university.id)
        db.add(db_athletic)

    # Create extracurriculars
    for extracurricular in university.extracurriculars:
        db_extracurricular = Extracurricular(
            **extracurricular.model_dump(), university_id=db_university.id
        )
        db.add(db_extracurricular)

    db.commit()
    return transform_university_data([db_university])[0]

@router.get("/university-groups", response_model=List[str])
def get_university_groups(db: Session = Depends(get_db)):
    try:
        # Fetch distinct university groups
        university_groups = db.query(University.university_group).distinct().all()
        # Extract the group names from the tuples
        groups = [group[0] for group in university_groups if group[0] is not None]
        return sorted(set(groups))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/")
async def get_universities(
    skip: int = 0, limit: int = 10, db: Session = Depends(get_db)
):
    universities = fetch_all_universities(db, skip, limit)
    return transform_university_data(universities)


@router.get("/grid")
async def get_universities_grid(
        university_name: str = Query(None, description="Search university by name"),
        status: str = Query(None, description="Filter by university status"),
        assigned_to : uuid.UUID = Query(None, description="Filter by assigned user"),
        state: str = Query(None, description="Filter by state"),
        has_programs: Optional[bool] = Query(None, description="Only universities with programs"),
        has_athletics: Optional[bool] = Query(None, description="Only universities with athletics"),
        university_group: Optional[str] = Query(None, description="Filter by university group"),
        skip: int = 0, limit: int = 10,
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user)):


    query = db.query(University)
    if UserRole.STAFF in [
        role.role for role in current_user.roles
    ] or UserRole.SUPERUSER in [role.role for role in current_user.roles]:
        # No additional filters for staff or superuser
        pass
    else:
        # Apply default filter for users without staff or superuser roles
        query = query.filter(University.status == UniversityStatus.PUBLISHED)

    if university_name:
        query = query.filter(University.name.ilike(f"%{university_name}%"))

    if status:
        status_list = status.split(",")
        query = query.filter(University.status.in_(status_list))

    if state:
        state_list = state.split(",")
        query = query.filter(University.state.in_(state_list))

    if assigned_to:
        query = query.filter(University.assigned_to == assigned_to)
        
    if university_group:
        if not isinstance(university_group, str) or len(university_group.strip()) == 0:
            raise HTTPException(status_code=400, detail="Invalid university_group parameter")
        query = query.filter(University.university_group == university_group.strip())    

    if has_programs is True:
        query = query.filter(
            db.query(Program).filter(Program.university_id == University.id).exists()
        )
    elif has_programs is False:
        query = query.filter(
            ~db.query(Program).filter(Program.university_id == University.id).exists()
        )

    if has_athletics is True:
        query = query.filter(
            db.query(Athletics)
            .filter(Athletics.university_id == University.id)
            .exists()
        )
    elif has_athletics is False:
        query = query.filter(
            ~db.query(Athletics)
            .filter(Athletics.university_id == University.id)
            .exists()
        )

    # Get total count before pagination
    total_count = query.count()

    # Apply pagination
    universities = query.order_by(University.name).offset(skip).limit(limit).all()

    response = []
    for uni in universities:
        response.append({
            "id": uni.id,
            "name": uni.name,
            "state": uni.state,
            "contact_phone": uni.contact_phone,
            "contact_email": uni.contact_email,
            "created_at": uni.created_at,
            "updated_at": uni.updated_at,
            "status": uni.status,
            "university_group": uni.university_group,
            "assigned_to": uni.assigned_to_user.email if uni.assigned_to_user else None,
            "created_by": uni.created_by_user.email if uni.created_by_user else None,
            "approved_by": uni.approved_by_user.email if uni.approved_by_user else None,
        })
    
    return {
        "count": len(response),
        "results": response,
        "page": (skip // limit) + 1,
        "total_pages": (total_count + limit - 1) // limit,
        "total_count": total_count,
    }


@router.get("/AllAthletics", response_model=list[str])
def get_all_athletics(
    gender: Literal["male", "female"] | None = Query(
        None, description="Filter sports by gender"
    ),
    _: Session = Depends(get_db),
):
    # TODO: Change the api uri to use small letters
    # Keep the commented code for future reference
    # if gender:
    #     athletics = db.query(Athletics.title).filter(Athletics.gender.ilike(gender)).distinct().all()
    # else:
    #     athletics = db.query(Athletics.title).distinct().all()
    # return sorted(set([ath[0] for ath in athletics]))
    with open(SPORTS_JSON_FILE_PATH) as file:
        sports_data = file.read()
    sports_json = json.loads(sports_data)
    if gender:
        return sorted(sports_json.get(gender, []))
    else:
        return sorted(sports_json.get("default", []))


@router.get("/search")
def search_university_by_name(
    university_name: str = Query(..., description="Search university by name"),
    db: Session = Depends(get_db),
):
    universities = (
        db.query(University).filter(University.name.ilike(f"%{university_name}%")).all()
    )
    return transform_university_data(universities)


@router.get("/major-offerings")
def major_offerings_list(db: Session = Depends(get_db)):
    major_offerings = db.query(Program.title).distinct().all()
    return sorted([major[0] for major in major_offerings])


@router.get("/extracurriculars")
def extracurriculars(db: Session = Depends(get_db)):
    extracurriculars = db.query(Extracurricular.title).distinct().all()
    return sorted([ext[0] for ext in extracurriculars])


@router.get("/filter")
async def filter_universities(
    name_search: str = Query(None, description="Search by university name"),
    min_act_score: int = Query(None, description="Minimum ACT score"),
    max_act_score: int = Query(None, description="Maximum ACT score"),
    min_admission_rate: float = Query(None, description="Minimum admission rate"),
    max_admission_rate: float = Query(None, description="Maximum admission rate"),
    min_sat_score: int = Query(None, description="Minimum SAT score"),
    max_sat_score: int = Query(None, description="Maximum SAT score"),
    min_graduation_rate: float = Query(None, description="Minimum graduation rate"),
    max_graduation_rate: float = Query(None, description="Maximum graduation rate"),
    min_cgpa_score: float = Query(None, description="Minimum CGPA score"),
    max_cgpa_score: float = Query(None, description="Maximum CGPA score"),
    ownership_type: str = Query(None, description="Ownership type (public/private)"),
    course_search: str = Query(None, description="Program available"),
    university_group: Optional[str] = Query(None, description="Group of universities"),
    state: str = Query(None, description="Filter by state"),
    skip: int = 0,
    limit: int = 10,
    db: Session = Depends(get_db),
):
    # Start with base query - include school_size for ordering
    query = db.query(University.id, University.name, University.school_size).distinct()

    # Always join with Program to avoid empty results
    query = query.outerjoin(Program, Program.university_id == University.id)

    # Add filters
    query = query.filter(University.status == UniversityStatus.PUBLISHED)

    if name_search:
        name_search = name_search.lower().strip()
        name_parts = name_search.split()
        for part in name_parts:
            query = query.filter(func.lower(University.name).like(f"%{part}%"))

    if min_act_score is not None:
        query = query.filter(
            (University.act_min >= float(min_act_score)) | (University.act_min == None)
        )
    if max_act_score is not None:
        query = query.filter(
            (University.act_avg <= float(max_act_score)) | (University.act_avg == None)
        )

    if min_admission_rate is not None:
        query = query.filter(
            (University.admission_rate >= float(min_admission_rate)) | (University.admission_rate == None)
        )
    if max_admission_rate is not None:
        query = query.filter(
            (University.admission_rate <= float(max_admission_rate)) | (University.admission_rate == None)
        )

    if min_sat_score is not None:
        query = query.filter(
            (University.sat_min >= float(min_sat_score)) | (University.sat_min == None)
        )
    if max_sat_score is not None:
        query = query.filter(
            (University.sat_avg <= float(max_sat_score)) | (University.sat_avg == None)
        )

    if min_graduation_rate is not None:
        query = query.filter(
            (University.graduation_rate >= float(min_graduation_rate)) | (University.graduation_rate == None)
        )
    if max_graduation_rate is not None:
        query = query.filter(
            (University.graduation_rate <= float(max_graduation_rate)) | (University.graduation_rate == None)
        )

    if min_cgpa_score is not None:
        query = query.filter(
            (University.cgpa_min >= float(min_cgpa_score)) | (University.cgpa_min == None)
        )
    if max_cgpa_score is not None:
        query = query.filter(
            (University.cgpa_avg <= float(max_cgpa_score)) | (University.cgpa_avg == None)
        )

    if ownership_type:
        query = query.filter(University.ownership == ownership_type)

    if course_search:
        query = query.filter(Program.title.ilike(f"%{course_search}%"))
        
    if university_group:
        if not isinstance(university_group, str) or len(university_group.strip()) == 0:
            raise HTTPException(status_code=400, detail="Invalid university_group parameter")
        query = query.filter(University.university_group == university_group.strip())

    if state:
        state_list = state.split(",")
        query = query.filter(University.state.in_(state_list))

    # Get total count before pagination
    total_count = query.count()

    # Get paginated results - sort by school size descending (largest first) with nulls last, then by name
    universities = query.order_by(University.school_size.desc().nulls_last(), University.name).offset(skip).limit(limit).all()

    # Load full university data for results
    university_ids = [u.id for u in universities]
    full_universities = (
        db.query(University).filter(University.id.in_(university_ids)).all()
    )

    filtered = []
    for university in full_universities:
        filtered_university = {
            "id": university.id,
            "name": university.name,
            "website": university.website,
            "type": university.ownership,
            "location": {"city": university.city, "state": university.state},
            "admission_rate": university.admission_rate,
            "graduation_rate": university.graduation_rate,
            "sat_min": university.sat_min,
            "sat_avg": university.sat_avg,
            "sat_perc25": university.sat_perc25,
            "sat_perc50": university.sat_perc50,
            "sat_perc75": university.sat_perc75,
            "act_min": university.act_min,
            "act_avg": university.act_avg,
            "act_perc25": university.act_perc25,
            "act_perc50": university.act_perc50,
            "act_perc75": university.act_perc75,
            "cgpa_min": university.cgpa_min,
            "cgpa_avg": university.cgpa_avg,
            "cgpa_perc25": university.cgpa_perc25,
            "cgpa_perc50": university.cgpa_perc50,
            "cgpa_perc75": university.cgpa_perc75,
            "university_group": university.university_group,
            "school_size": university.school_size,
            "logo_url": university.logo_url,
        }
        filtered.append(filtered_university)

    return {
        "count": len(filtered),
        "results": filtered,
        "page": (skip // limit) + 1,
        "total_pages": (total_count + limit - 1) // limit,
        "total_count": total_count,
    }


@router.get("/states", response_model=list[dict])
async def get_states_with_counts(
    session: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    with open("app/data/STATES.json") as f:
        us_states = json.load(f)

    is_superuser = any(
        role.role == UserRole.SUPERUSER or role.role == UserRole.STAFF
        for role in current_user.roles
    )

    from sqlalchemy import case

    statement = (
        select(
            University.state,
            func.count(
                case((University.status == UniversityStatus.PUBLISHED, 1), else_=None)
            ).label("published"),
            func.count(
                case((University.status == UniversityStatus.READY, 1), else_=None)
            ).label("ready"),
        )
        .where(University.state != None)
        .group_by(University.state)
    )
    results = session.exec(statement).all()

    response = []
    for state_code, published, ready in results:
        state_data = {"state": us_states.get(state_code, state_code), "abb": state_code}
        if is_superuser:
            state_data.update({"published": published or 0, "ready": ready or 0})
        response.append(state_data)

    return response


@router.post("/assign")
def assign_universities(
    university_ids: list[uuid.UUID],
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if UserRole.STAFF not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="You are not authorized to view this resource"
        )

    db_user = db.query(User).filter(User.id == user_id).first()
    if db_user is None:
        raise HTTPException(status_code=404, detail="User not found")

    for university_id in university_ids:
        db_university = (
            db.query(University).filter(University.id == university_id).first()
        )
        if db_university is None:
            raise HTTPException(
                status_code=404, detail=f"University with ID {university_id} not found"
            )

        db_university.assigned_to = user_id
        db.commit()

    return {"message": "Universities assigned successfully"}


@router.post("/request-approval")
def request_universities(
    university_ids: list[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if UserRole.STAFF not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="You are not authorized to view this resource"
        )

    for university_id in university_ids:
        db_university = (
            db.query(University).filter(University.id == university_id).first()
        )
        if db_university is None:
            raise HTTPException(
                status_code=404, detail=f"University with ID {university_id} not found"
            )

        db_university.status = UniversityStatus.PENDING_APPROVAL
        db_university.updated_by = current_user.id
        db.commit()

    return {"message": "Universities requested for approval successfully"}


@router.post("/approve")
def approve_universities(
    university_ids: list[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if UserRole.STAFF not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="You are not authorized to view this resource"
        )

    for university_id in university_ids:
        db_university = (
            db.query(University).filter(University.id == university_id).first()
        )
        if db_university is None:
            raise HTTPException(
                status_code=404, detail=f"University with ID {university_id} not found"
            )

        db_university.status = UniversityStatus.PUBLISHED
        db_university.approved_by = current_user.id
        db_university.updated_by = current_user.id
        db_university.approved_at = datetime.now(timezone.utc)
        db.commit()

    return {"message": "Universities approved successfully"}


@router.post("/reject")
def reject_universities(
    university_ids: list[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if UserRole.STAFF not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="You are not authorized to view this resource"
        )

    for university_id in university_ids:
        db_university = (
            db.query(University).filter(University.id == university_id).first()
        )
        if db_university is None:
            raise HTTPException(
                status_code=404, detail=f"University with ID {university_id} not found"
            )

        db_university.status = UniversityStatus.REJECTED
        db.commit()

    return {"message": "Universities rejected successfully"}


@router.post("/hold")
def hold_universities(
    university_ids: list[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if UserRole.STAFF not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="You are not authorized to view this resource"
        )

    for university_id in university_ids:
        db_university = (
            db.query(University).filter(University.id == university_id).first()
        )
        if db_university is None:
            raise HTTPException(
                status_code=404, detail=f"University with ID {university_id} not found"
            )

        db_university.status = UniversityStatus.HOLD
        db.commit()

    return {"message": "Universities put on hold successfully"}


@router.get("/{university_id}/sources", response_model=list[Source])
def get_university_sources(university_id: str, db: Session = Depends(get_db)):
    try:
        # Validate university_id is a valid UUID
        try:
            university_uuid = uuid.UUID(university_id)
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=400,
                detail="Invalid university_id format. Must be a valid UUID.",
            )

        # 1. Check if university exists
        university = db.get(University, university_uuid)
        if not university:
            raise HTTPException(status_code=404, detail="University not found")

        # 2. Fetch sources for the university
        sources = db.query(Source).filter(Source.university_id == university_uuid).all()

        return sources
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{university_id}")
def get_university(university_id: str, db: Session = Depends(get_db)):
    try:
        # Validate university_id is a valid UUID
        try:
            university_uuid = uuid.UUID(university_id)
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=400,
                detail="Invalid university_id format. Must be a valid UUID.",
            )

        university = (
            db.query(University).filter(University.id == university_uuid).first()
        )
        if university is None:
            raise HTTPException(status_code=404, detail="University not found")
        return transform_university_data([university])[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{university_id}/extra-data")
def get_university_extra_data(university_id: str, db: Session = Depends(get_db)):
    """Get all extra data for a university."""
    try:
        # Validate university_id is a valid UUID
        try:
            university_uuid = uuid.UUID(university_id)
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=400,
                detail="Invalid university_id format. Must be a valid UUID.",
            )

        # Check if university exists
        university = (
            db.query(University).filter(University.id == university_uuid).first()
        )
        if university is None:
            raise HTTPException(status_code=404, detail="University not found")
        
        # Get all extra data for this university
        extra_data = (
            db.query(UniversityExtraData)
            .filter(UniversityExtraData.university_id == university_uuid)
            .all()
        )
        
        # Return the extra data as a list of dicts
        return [
            {
                "id": str(item.id),
                "university_id": str(item.university_id),
                "key": item.key,
                "value": item.value,
                "created_at": item.created_at.isoformat() if item.created_at else None,
                "updated_at": item.updated_at.isoformat() if hasattr(item, 'updated_at') and item.updated_at else None,
            }
            for item in extra_data
        ]
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching extra data for university {university_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{university_id}", response_model=None)
def update_university(
    university_id: str,
    university: UniversityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    print(f"[DEBUG] ===== UNIVERSITY UPDATE FUNCTION CALLED =====")
    print(f"[DEBUG] university_id type: {type(university_id)}, value: {university_id}")
    print(f"[DEBUG] university type: {type(university)}, value: {university}")

    try:
        print(f"[DEBUG] University update request for ID: {university_id}")
        print(f"[DEBUG] Current user: {current_user.email if current_user else 'None'}")
        print(f"[DEBUG] University input data: {university.model_dump() if university else 'None'}")

        if not any(role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles):
            raise HTTPException(status_code=403, detail="Not authorized to create questions")

        university_input = university
        print(f"[DEBUG] University input after assignment: {university_input.model_dump()}")

        db_university = (
            db.query(University)
            .filter(University.id == uuid.UUID(university_id))
            .first()
        )
        if db_university is None:
            raise HTTPException(status_code=404, detail="University not found")
        # Update university fields
        for key, value in university_input.model_dump(
            exclude={"id", "programs", "athletics", "extracurriculars"}
        ).items():
            setattr(db_university, key, value)

        # Update or delete existing related records
        existing_program_ids = {
            uuid.UUID(program.id)
            for program in university_input.programs
            if program.id is not None
        }

        # Update or delete programs
        for db_program in (
            db.query(Program).filter(Program.university_id == db_university.id).all()
        ):
            if db_program.id in existing_program_ids:
                try:
                    # Update existing program
                    program = next(
                        (
                            p
                            for p in university_input.programs
                            if uuid.UUID(p.id) == db_program.id
                        ),
                        None,
                    )
                    if program:
                        print(f"[DEBUG] Updating program {db_program.id}: {program.title}, pricing_type: {program.pricing_type}")
                        db_program.title = program.title
                        db_program.cip_code = program.cip_code
                        db_program.level = program.level
                        db_program.duration = program.duration
                        db_program.credits = program.credits
                        db_program.pricing_type = program.pricing_type
                        db_program.flat_fee_in_state = program.flat_fee_in_state
                        db_program.flat_fee_out_of_state = program.flat_fee_out_of_state
                        print(f"[DEBUG] Set db_program.pricing_type to: {db_program.pricing_type}")

                except Exception as e:
                    logger.error("Program update failed", program_id=db_program.id, error=str(e))
                    # Optionally raise HTTPException or handle error
                    raise HTTPException(
                        status_code=400,
                        detail=f"Error updating program {db_program.id}: {str(e)}",
                    )
            else:
                # Delete program not found in request
                db.delete(db_program)

        # Insert new programs
        for program in university_input.programs:
            if program.id is None:
                db_program = Program(
                    title=program.title,
                    cip_code=program.cip_code,
                    level=program.level,
                    duration=program.duration,
                    credits=program.credits,
                    pricing_type=program.pricing_type,
                    flat_fee_in_state=program.flat_fee_in_state,
                    flat_fee_out_of_state=program.flat_fee_out_of_state,
                    university_id=db_university.id,
                )
                db.add(db_program)

        db.query(Athletics).filter(Athletics.university_id == db_university.id).delete()
        db.query(Extracurricular).filter(
            Extracurricular.university_id == db_university.id
        ).delete()

        for athletic in university_input.athletics:
            db_athletic = Athletics(
                title=athletic.title,
                gender=athletic.gender,
                division=athletic.division,
                # div_num=athletic.div_num,
                university_id=db_university.id,
            )
            db.add(db_athletic)

        for extracurricular in university_input.extracurriculars:
            db_extracurricular = Extracurricular(
                title=extracurricular.title,
                university_id=db_university.id,
            )
            db.add(db_extracurricular)

        db_university.updated_by = current_user.id

        db.commit()
        db.refresh(db_university)

        return transform_university_data([db_university])[0]
    except ValidationError as ve:
        print(f"[DEBUG] Pydantic ValidationError: {ve}")
        print(f"[DEBUG] ValidationError details: {ve.errors()}")
        logger.error("University update validation failed", error=str(ve))
        raise HTTPException(status_code=422, detail=ve.errors())
    except HTTPException as he:
        print(f"[DEBUG] HTTPException: status={he.status_code}, detail={he.detail}")
        raise
    except Exception as e:
        print(f"[DEBUG] Exception in university update: {type(e).__name__}: {str(e)}")
        print(f"[DEBUG] Exception details: {repr(e)}")
        import traceback
        print(f"[DEBUG] Full traceback: {traceback.format_exc()}")
        logger.error("University update failed", error=str(e))
        raise


@router.delete("/{university_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_university(
    university_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        # Validate university_id is a valid UUID
        try:
            university_uuid = uuid.UUID(university_id)
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=400,
                detail="Invalid university_id format. Must be a valid UUID.",
            )

        if UserRole.STAFF not in [role.role for role in current_user.roles]:
            raise HTTPException(
                status_code=403, detail="You are not authorized to delete a university"
            )

        db_university = (
            db.query(University).filter(University.id == university_uuid).first()
        )
        if db_university is None:
            raise HTTPException(status_code=404, detail="University not found")

        # Delete user_context_qnas related to this university through the chain:
        # University -> PIQ -> PIQSubmission -> UserContextQNA
        
        # First, get all PIQs for this university
        piqs = db.query(PIQ).filter(PIQ.university_id == university_uuid).all()
        piq_ids = [piq.id for piq in piqs]
        
        if piq_ids:
            # Get all PIQSubmissions for these PIQs
            piq_submissions = db.query(PIQSubmission).filter(
                PIQSubmission.piq_id.in_(piq_ids)
            ).all()
            submission_ids = [submission.id for submission in piq_submissions]
            
            if submission_ids:
                # Delete all UserContextQNAs for these submissions
                db.query(UserContextQNA).filter(
                    UserContextQNA.piq_submission_id.in_(submission_ids)
                ).delete(synchronize_session=False)

        # Now delete the university (this will cascade to PIQ, PIQSubmission, etc.)
        db.delete(db_university)
        db.commit()
        return None
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def fetch_all_universities(db: Session, skip: int = 0, limit: int = 1000):
    universities_query = (
        db.query(University)
        .filter(University.status == UniversityStatus.PUBLISHED)
        .offset(skip)
        .limit(limit)
    )
    universities = universities_query.all()

    # Fetch related data in separate queries
    university_ids = [u.id for u in universities]

    programs = db.query(Program).filter(Program.university_id.in_(university_ids)).all()
    athletics = (
        db.query(Athletics).filter(Athletics.university_id.in_(university_ids)).all()
    )
    extracurriculars = (
        db.query(Extracurricular)
        .filter(Extracurricular.university_id.in_(university_ids))
        .all()
    )

    # Create lookup dictionaries
    programs_by_uni = {}
    athletics_by_uni = {}
    extracurriculars_by_uni = {}

    for program in programs:
        if program.university_id not in programs_by_uni:
            programs_by_uni[program.university_id] = []
        programs_by_uni[program.university_id].append(program)

    for athletic in athletics:
        if athletic.university_id not in athletics_by_uni:
            athletics_by_uni[athletic.university_id] = []
        athletics_by_uni[athletic.university_id].append(athletic)

    for extra in extracurriculars:
        if extra.university_id not in extracurriculars_by_uni:
            extracurriculars_by_uni[extra.university_id] = []
        extracurriculars_by_uni[extra.university_id].append(extra)

    # Attach related data to universities
    for university in universities:
        university.programs = programs_by_uni.get(university.id, [])
        university.athletics = athletics_by_uni.get(university.id, [])
        university.extracurriculars = extracurriculars_by_uni.get(university.id, [])
    return universities


def fetch_universities(skip: int = 0, limit: int = 1000):
    with Session(engine) as db:
        universities = fetch_all_universities(db, skip, limit)
        return universities


def load_university_data():
    global _university_data
    if _university_data is None or len(_university_data) == 0:
        api_response = fetch_universities()
        _university_data = transform_university_data(api_response)
    return _university_data
