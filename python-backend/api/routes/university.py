import uuid
from datetime import datetime
from typing import Any, List, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from pydantic import ValidationError
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from sqlmodel import select

from app.api.deps import get_current_user, get_db
from app.core.db import engine
from app.models.university import (
    Athletics,
    Extracurricular,
    Program,
    Source,
    University,
    UniversityCreate,
    UniversityLog,
    UniversityResponse,
    UniversityUpdate
)
from app.models.user import User
from app.uni_utils import transform_university_data

_university_data = None

router = APIRouter(prefix="/university", tags=["University"])

@router.post("/", status_code=status.HTTP_201_CREATED)
def create_university(university: UniversityCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    
    if "STAFF" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="You are not authorized to create a university")
    
    university.created_by = current_user.id
    university.status = "DRAFT"
    # Create university
    db_university = University(**university.model_dump(exclude={'programs', 'athletics', 'extracurriculars'}))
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
        db_extracurricular = Extracurricular(**extracurricular.model_dump(), university_id=db_university.id)
        db.add(db_extracurricular)
    
    db.commit()
    previous_data = {
        "university": db_university.model_dump(),
        "programs": [p.model_dump() for p in db_university.programs],
        "athletics": [a.model_dump() for a in db_university.athletics],
        "extracurriculars": [e.model_dump() for e in db_university.extracurriculars]
    }
    create_university_log(previous_data, university, current_user, "CREATE", db)
    return transform_university_data([db_university])[0]

@router.get("/")
async def get_universities(skip: int = 0, limit: int = 10, db: Session = Depends(get_db)):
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
        skip: int = 0, limit: int = 10,
        db: Session = Depends(get_db)):

    query = db.query(University)

    if university_name:
        query = query.filter(University.name.ilike(f"%{university_name}%"))

    if status:
        status_list = status.split(',')
        query = query.filter(University.status.in_(status_list))

    if state:
        state_list = state.split(',')
        query = query.filter(University.state.in_(state_list))

    if assigned_to:
        query = query.filter(University.assigned_to == assigned_to)

    if has_programs is True:
        query = query.filter(
            db.query(Program)
            .filter(Program.university_id == University.id)
            .exists()
        )
    elif has_programs is False:
        query = query.filter(
            ~db.query(Program)
            .filter(Program.university_id == University.id)
            .exists()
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
            "assigned_to": uni.assigned_to_user.email if uni.assigned_to_user else None,
            "created_by": uni.created_by_user.email if uni.created_by_user else None,
            "approved_by": uni.approved_by_user.email if uni.approved_by_user else None,
        })
    
    return {
        "count": len(response),
        "results": response,
        "page": (skip // limit) + 1,
        "total_pages": (total_count + limit - 1) // limit,
        "total_count": total_count
    }

@router.get("/AllAthletics", response_model=List[str])
def get_all_athletics(gender: str = Query(None, description="Filter sports by gender"), db: Session = Depends(get_db)):
    if gender:
        athletics = db.query(Athletics.title).filter(Athletics.gender.ilike(gender)).distinct().all()
    else:
        athletics = db.query(Athletics.title).distinct().all()
    return sorted(set([ath[0] for ath in athletics]))

@router.get("/search")
def search_university_by_name(university_name: str = Query(..., description="Search university by name"), db: Session = Depends(get_db)):
    universities = db.query(University).filter(University.name.ilike(f"%{university_name}%")).all()
    return transform_university_data(universities)

@router.get("/major-offerings")
def major_offerings_list(db: Session = Depends(get_db)):
    major_offerings = db.query(Program.title).distinct().all()
    return sorted([major[0] for major in major_offerings])

@router.get("/extracurriculars")
def extracurriculars(db: Session = Depends(get_db)):
    extracurriculars = db.query(Extracurricular.type).distinct().all()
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
    min_annual_cost: int = Query(None, description="Minimum annual cost (in-state)"),
    max_annual_cost: int = Query(None, description="Maximum annual cost (in-state)"),
    ownership_type: str = Query(None, description="Ownership type (public/private)"),
    course_search: str = Query(None, description="Program available"),
    skip: int = 0,
    limit: int = 10,
    db: Session = Depends(get_db)
):
    query = db.query(University)
    
    if name_search:
        # clean the name search
        name_search = name_search.lower().strip()
        # split the name search into parts
        name_parts = name_search.split()
        # filter the query by each part
        for part in name_parts:
            query = query.filter(func.lower(University.name).like(f"%{part}%"))
    
    if min_act_score:
        query = query.filter(University.act_min >= min_act_score)
    if max_act_score:
        query = query.filter(University.act_max <= max_act_score)
    
    if min_admission_rate:
        query = query.filter(University.admission_rate >= min_admission_rate)
        
    if max_admission_rate:
        query = query.filter(University.admission_rate <= max_admission_rate)
    
    if min_sat_score:
        query = query.filter(University.sat_min >= min_sat_score)
    if max_sat_score:
        query = query.filter(University.sat_max <= max_sat_score)
        
    if min_graduation_rate:
        query = query.filter(University.graduation_rate >= min_graduation_rate)
        
    if max_graduation_rate:
        query = query.filter(University.graduation_rate <= max_graduation_rate)
        
    if min_annual_cost:
        query = query.filter(University.tuition_in_state >= min_annual_cost)
        
    if max_annual_cost:
        query = query.filter(University.tuition_in_state <= max_annual_cost)
    
    if ownership_type:
        query = query.filter(University.ownership == ownership_type)
        
    if course_search:
        query = query.filter(Program.title.ilike(f"%{course_search}%"))
        
    universities = query.offset(skip).limit(limit).all()
    filtered = []
    for university in universities:
        filtered_university = {
                "id": university.id,
                "name": university.name,
                "website": university.website,
                "type": university.ownership,
                "location": {
                    "city": university.city,
                    "state": university.state
                },
                "admission_rate": university.admission_rate,
                "graduation_rate": university.graduation_rate,
                "sat_scores": {
                    "min": university.sat_min,
                    "max": university.sat_max,
                    "avg": university.sat_avg,
                    "perc25": university.sat_perc25,
                    "perc50": university.sat_perc50,
                    "perc75": university.sat_perc75
                },
                "act_scores": {
                    "min": university.act_min,
                    "max": university.act_max,
                    "avg": university.act_avg,
                    "perc25": university.act_perc25,
                    "perc50": university.act_perc50,
                    "perc75": university.act_perc75
                },
                "in_state_tuition": university.tuition_in_state,
                "logo_url": university.logo_url,
            }
        filtered.append(filtered_university)
        
    total_count = len(filtered)
    paginated = filtered[skip : skip + limit]
    
    return {
        "count": len(paginated),
        "results": paginated,
        "page": (skip // limit) + 1,
        "total_pages": (total_count + limit - 1) // limit,        
    }
        

@router.get("/states", response_model=List[str])
async def get_unique_states(session: Session = Depends(get_db)):
    statement = select(University.state).distinct().where(University.state.isnot(None))
    results = session.exec(statement).all()
    return sorted(set(results))


@router.post("/assign")
def assign_universities(
    university_ids: List[uuid.UUID],
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if "STAFF" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="You are not authorized to view this resource")
    
    db_user = db.query(User).filter(User.id == user_id).first()
    if db_user is None:
        raise HTTPException(status_code=404, detail="User not found")
    
    for university_id in university_ids:
        db_university = db.query(University).filter(University.id == university_id).first()
        if db_university is None:
            raise HTTPException(status_code=404, detail=f"University with ID {university_id} not found")
        
        db_university.assigned_to = user_id
        db.commit()
    
    return {"message": "Universities assigned successfully"}

@router.post("/request-approval")
def request_universities(
    university_ids: List[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if "STAFF" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="You are not authorized to view this resource")
    
    for university_id in university_ids:
        db_university = db.query(University).filter(University.id == university_id).first()
        if db_university is None:
            raise HTTPException(status_code=404, detail=f"University with ID {university_id} not found")
        
        db_university.status = "PENDING_APPROVAL"
        db_university.updated_by = current_user.id
        db.commit()
    
    return {"message": "Universities requested for approval successfully"}
    
@router.post("/approve")
def approve_universities(
    university_ids: List[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if "STAFF" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="You are not authorized to view this resource")
    
    for university_id in university_ids:
        db_university = db.query(University).filter(University.id == university_id).first()
        if db_university is None:
            raise HTTPException(status_code=404, detail=f"University with ID {university_id} not found")
        
        db_university.status = "PUBLISHED"
        db_university.approved_by = current_user.id
        db_university.updated_by = current_user.id
        db_university.approved_at = datetime.utcnow()
        db.commit()
    
    return {"message": "Universities approved successfully"}


@router.post("/reject")
def reject_universities(
    university_ids: List[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):  
    if "STAFF" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="You are not authorized to view this resource")
    
    for university_id in university_ids:
        db_university = db.query(University).filter(University.id == university_id).first()
        if db_university is None:
            raise HTTPException(status_code=404, detail=f"University with ID {university_id} not found")
        
        db_university.status = "REJECTED"
        db.commit()
    
    return {"message": "Universities rejected successfully"}


@router.post("/hold")
def hold_universities(
    university_ids: List[uuid.UUID],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):  
    if "STAFF" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="You are not authorized to view this resource")
    
    for university_id in university_ids:
        db_university = db.query(University).filter(University.id == university_id).first()
        if db_university is None:
            raise HTTPException(status_code=404, detail=f"University with ID {university_id} not found")
        
        db_university.status = "HOLD"
        db.commit()
    
    return {"message": "Universities put on hold successfully"}

@router.get("/{university_id}/sources", response_model=List[Source])
def get_university_sources(university_id: str, db: Session = Depends(get_db)):
    try:
        # Validate university_id is a valid UUID
        try:
            university_uuid = uuid.UUID(university_id)
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="Invalid university_id format. Must be a valid UUID.")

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
            raise HTTPException(status_code=400, detail="Invalid university_id format. Must be a valid UUID.")

        university = db.query(University).filter(University.id == university_uuid).first()
        if university is None:
            raise HTTPException(status_code=404, detail="University not found")
        return transform_university_data([university])[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/{university_id}", response_model=None)
def update_university(university_id: str, university: Any = Body(...), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        if "STAFF" not in [role.role for role in current_user.roles]:
            raise HTTPException(status_code=403, detail="You are not authorized to update a university")
        
        try:
            university_input = UniversityUpdate.model_validate_json(university)
        except ValidationError as e:
            raise HTTPException(status_code=400, detail=e.errors())
        
        db_university = db.query(University).filter(University.id == uuid.UUID(university_id)).first()
        if db_university is None:
            raise HTTPException(status_code=404, detail="University not found")
        # Update university fields
        for key, value in university_input.model_dump(exclude={'programs', 'athletics', 'extracurriculars'}).items():
            setattr(db_university, key, value)
            
        # Update or delete existing related records
        existing_program_ids = {uuid.UUID(program.id) for program in university_input.programs if program.id is not None}
        
        # Update or delete programs
        for db_program in db.query(Program).filter(Program.university_id == db_university.id).all():
            if db_program.id in existing_program_ids:
                try:
                    # Update existing program
                    program = next((p for p in university_input.programs if uuid.UUID(p.id) == db_program.id), None)
                    if program:
                        db_program.title = program.title
                        db_program.designation = program.designation
                        db_program.level = program.level
                        db_program.duration = program.duration
                        db_program.credits = program.credits
                        
                except Exception as e:
                    print(f"Error updating program {db_program.id}: {str(e)}")
                    # Optionally raise HTTPException or handle error
                    raise HTTPException(
                        status_code=400,
                        detail=f"Error updating program {db_program.id}: {str(e)}"
                    )
            else:
                # Delete program not found in request
                db.delete(db_program)

        # Insert new programs
        for program in university_input.programs:
            if program.id is None:
                db_program = Program(
                    title=program.title,
                    designation=program.designation,
                    level=program.level,
                    duration=program.duration,
                    credits=program.credits,
                    university_id=db_university.id
                )
                db.add(db_program)

        db.query(Athletics).filter(Athletics.university_id == db_university.id).delete()
        db.query(Extracurricular).filter(Extracurricular.university_id == db_university.id).delete()
        
        for athletic in university_input.athletics:
            db_athletic = Athletics(
                title=athletic.title,
                gender=athletic.gender,
                division=athletic.division,
                div_num=athletic.div_num,
                university_id=db_university.id
            )
            db.add(db_athletic)
        
        for extracurricular in university_input.extracurriculars:
            db_extracurricular = Extracurricular(
                title=extracurricular.title,
                type=extracurricular.type,
                university_id=db_university.id
            )
            db.add(db_extracurricular)

        db_university.updated_by = current_user.id
        
        db.commit()
        db.refresh(db_university)
        
        # previous_data = {
        #     "university": db_university.model_dump(),
        #     "programs": [p.model_dump() for p in db_university.programs],
        #     "athletics": [a.model_dump() for a in db_university.athletics],
        #     "extracurriculars": [e.model_dump() for e in db_university.extracurriculars]
        # }
        
        # create_university_log(previous_data, university.model_dump(), current_user, "UPDATE", db)
        return transform_university_data([db_university])[0]
    except Exception as e:
        print("--------------------------------")
        print("Error in update_university:", str(e))
        print("--------------------------------")
        raise

@router.delete("/{university_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_university(university_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        # Validate university_id is a valid UUID
        try:
            university_uuid = uuid.UUID(university_id)
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="Invalid university_id format. Must be a valid UUID.")

        if "STAFF" not in [role.role for role in current_user.roles]:
            raise HTTPException(status_code=403, detail="You are not authorized to delete a university")
        
        db_university = db.query(University).filter(University.id == university_uuid).first()
        if db_university is None:
            raise HTTPException(status_code=404, detail="University not found")
        
        db.delete(db_university)
        db.commit()
        return None 
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def create_university_log(prev: UniversityResponse, new: UniversityResponse, user: User, action: str, db: Session):
    log = UniversityLog(
        university_id=prev.id,
        user_id=user.id,
        action=action,
        previous_data=prev.model_dump() if prev else {},
        new_data=new.model_dump(),
    )

def fetch_all_universities(db: Session, skip: int = 0, limit: int = 1000):
    universities_query = db.query(University).offset(skip).limit(limit)
    universities = universities_query.all()

    # Fetch related data in separate queries
    university_ids = [u.id for u in universities]
    
    programs = (db.query(Program)
                .filter(Program.university_id.in_(university_ids))
                .all())
    athletics = (db.query(Athletics)
                .filter(Athletics.university_id.in_(university_ids))
                .all())
    extracurriculars = (db.query(Extracurricular)
                        .filter(Extracurricular.university_id.in_(university_ids))
                        .all())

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
    if _university_data is None:
        api_response = fetch_universities()
        _university_data = transform_university_data(api_response)
    return _university_data




