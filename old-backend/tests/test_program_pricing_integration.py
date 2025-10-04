"""
Integration tests for Program pricing fields in University API.

Tests the updated university API endpoints to ensure:
- Program creation with pricing fields works correctly
- Program updates with pricing fields work correctly
- Validation is properly enforced for pricing data
- University API properly handles the new pricing fields
"""

import pytest
import uuid
import json
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.pool import StaticPool
from sqlmodel import Session
from unittest.mock import Mock

from app.main import app
from app.models import SQLModel
from app.models.university import University, Program, PricingType
from app.models.user import User
from app.constants.user_role import UserRole
from app.api.deps import get_db, get_current_user


class TestProgramPricingIntegrationAPI:
    """Test Program pricing fields integration with University API."""

    def _get_base_university_update_data(self, university):
        """Helper to get base update data with all required fields."""
        return {
            "id": str(university.id),  # Required by UniversityUpdate schema
            "created_by": str(university.created_by),
            "name": university.name,
            "s_card_id": university.s_card_id,
            "version": university.version,
            "website": university.website,
            "latitude": university.latitude,
            "longitude": university.longitude,
            "address": university.address,
            "city": university.city,
            "state": university.state,
            "region": university.region,
            "division": university.division,
            "ownership": university.ownership,
        }

    @pytest.fixture(scope="function")
    def test_db_engine(self):
        """Create a test database engine with foreign key constraints."""
        engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )

        # Enable foreign key constraints in SQLite
        @event.listens_for(engine, "connect")
        def set_sqlite_pragma(dbapi_connection, connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        SQLModel.metadata.create_all(engine)
        return engine

    @pytest.fixture(scope="function")
    def test_db_session(self, test_db_engine):
        """Create a test database session."""
        with Session(test_db_engine) as session:
            yield session

    @pytest.fixture
    def mock_superuser(self, test_db_session):
        """Create a mock superuser for authentication."""
        # Create a real user in the database
        from app.models.user import User as DBUser
        user_id = uuid.uuid4()

        # First check if user exists
        existing = test_db_session.query(DBUser).filter_by(email="admin@test.com").first()
        if existing:
            user = Mock()
            user.id = existing.id
            user.email = existing.email
            user.name = existing.name
        else:
            # Create actual user in database
            db_user = DBUser(
                id=user_id,
                email="admin@test.com",
                name="Test Admin",
                is_superuser=True,
                is_active=True,
                hashed_password="hashed"
            )
            test_db_session.add(db_user)
            test_db_session.commit()

            user = Mock()
            user.id = user_id
            user.email = "admin@test.com"
            user.name = "Test Admin"

        # Mock roles - add both SUPERUSER and STAFF
        superuser_role = Mock()
        superuser_role.role = UserRole.SUPERUSER
        staff_role = Mock()
        staff_role.role = UserRole.STAFF
        user.roles = [superuser_role, staff_role]

        return user

    @pytest.fixture
    def test_client(self, test_db_session, mock_superuser):
        """Create a test client with database and auth overrides."""
        def override_get_db():
            try:
                yield test_db_session
            finally:
                pass

        def override_get_current_user():
            return mock_superuser

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_user] = override_get_current_user

        with TestClient(app) as client:
            yield client

        # Clean up overrides
        app.dependency_overrides.clear()

    @pytest.fixture
    def sample_university(self, test_db_session, mock_superuser):
        """Create a sample university for testing."""
        university = University(
            id=uuid.uuid4(),
            s_card_id=12345,
            name="Test University",
            version="1.0",
            website="https://test.edu",
            latitude=40.7128,
            longitude=-74.0060,
            address="123 Test St",
            city="Test City",
            state="NY",
            region="Northeast",
            division="Test Division",
            ownership="public",
            created_by=mock_superuser.id
        )
        test_db_session.add(university)
        test_db_session.commit()
        test_db_session.refresh(university)
        return university

    def test_create_university_with_flat_fee_programs(self, test_client, mock_superuser):
        """Test creating a university with flat fee pricing programs."""
        university_data = {
            "id": str(uuid.uuid4()),  # Required by schema but will be ignored by API
            "created_by": str(mock_superuser.id),
            "s_card_id": 54321,
            "name": "Flat Fee University",
            "version": "1.0",
            "website": "https://flatfee.edu",
            "latitude": 40.7128,
            "longitude": -74.0060,
            "address": "456 Flat Fee St",
            "city": "Fee City",
            "state": "CA",
            "region": "West",
            "division": "Fee Division",
            "ownership": "private",
            "programs": [
                {
                    "title": "Computer Science",
                    "level": 4,
                    "credits": 120,
                    "pricing_type": PricingType.FLAT_FEE.value,
                    "flat_fee_in_state": 18000.0,
                    "flat_fee_out_of_state": 28000.0
                },
                {
                    "title": "Engineering",
                    "level": 4,
                    "credits": 128,
                    "pricing_type": PricingType.CREDIT_BASED.value
                }
            ],
            "athletics": [],
            "extracurriculars": []
        }

        response = test_client.post("/api/v1/university", json=university_data)

        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Flat Fee University"
        assert len(data["programs"]) == 2

        # Check flat fee program
        cs_program = next(p for p in data["programs"] if p["title"] == "Computer Science")
        assert cs_program["pricing_type"] == PricingType.FLAT_FEE.value
        assert cs_program["flat_fee_in_state"] == 18000.0
        assert cs_program["flat_fee_out_of_state"] == 28000.0

        # Check credit-based program
        eng_program = next(p for p in data["programs"] if p["title"] == "Engineering")
        assert eng_program["pricing_type"] == PricingType.CREDIT_BASED.value
        assert eng_program["flat_fee_in_state"] is None
        assert eng_program["flat_fee_out_of_state"] is None

    def test_update_university_program_pricing_fields(self, test_client, test_db_session, sample_university):
        """Test updating university with modified program pricing fields."""
        # First create a program
        program = Program(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            title="Original Program",
            level=4,
            credits=120,
            pricing_type=PricingType.UNKNOWN.value
        )
        test_db_session.add(program)
        test_db_session.commit()

        # Update the university with modified program pricing
        update_data = self._get_base_university_update_data(sample_university)
        update_data.update({
            "programs": [
                {
                    "id": str(program.id),
                    "title": "Updated Program",
                    "level": 4,
                    "credits": 120,
                    "pricing_type": PricingType.FLAT_FEE.value,
                    "flat_fee_in_state": 22000.0,
                    "flat_fee_out_of_state": 35000.0
                }
            ],
            "athletics": [],
            "extracurriculars": []
        })

        response = test_client.put(f"/api/v1/university/{sample_university.id}", json=update_data)

        if response.status_code != 200:
            print(f"Response status: {response.status_code}")
            print(f"Response body: {response.text}")
        assert response.status_code == 200
        data = response.json()

        # Verify the program was updated with pricing fields
        updated_program = data["programs"][0]
        assert updated_program["title"] == "Updated Program"
        assert updated_program["pricing_type"] == PricingType.FLAT_FEE.value
        assert updated_program["flat_fee_in_state"] == 22000.0
        assert updated_program["flat_fee_out_of_state"] == 35000.0

    def test_create_new_program_with_pricing_in_update(self, test_client, sample_university):
        """Test creating new program with pricing fields during university update."""
        update_data = self._get_base_university_update_data(sample_university)
        update_data.update({
            "programs": [
                {
                    "id": None,  # New program
                    "title": "New Flat Fee Program",
                    "level": 4,
                    "credits": 130,
                    "pricing_type": PricingType.FLAT_FEE.value,
                    "flat_fee_in_state": 25000.0,
                    "flat_fee_out_of_state": 40000.0
                }
            ],
            "athletics": [],
            "extracurriculars": []
        })

        response = test_client.put(f"/api/v1/university/{sample_university.id}", json=update_data)

        assert response.status_code == 200
        data = response.json()

        # Verify the new program was created with pricing fields
        new_program = data["programs"][0]
        assert new_program["title"] == "New Flat Fee Program"
        assert new_program["pricing_type"] == PricingType.FLAT_FEE.value
        assert new_program["flat_fee_in_state"] == 25000.0
        assert new_program["flat_fee_out_of_state"] == 40000.0
        assert new_program["id"] is not None  # Should have been assigned an ID

    def test_validation_flat_fee_missing_amounts(self, test_client, mock_superuser):
        """Test that partial flat fee amounts are allowed (will use pricing rules)."""
        university_data = {
            "id": str(uuid.uuid4()),  # Required for university creation
            "created_by": str(mock_superuser.id),
            "s_card_id": 99999,
            "name": "Invalid University",
            "version": "1.0",
            "website": "https://invalid.edu",
            "latitude": 40.0,
            "longitude": -74.0,
            "address": "Invalid St",
            "city": "Invalid City",
            "state": "XX",
            "region": "Invalid",
            "division": "Invalid",
            "ownership": "public",
            "programs": [
                {
                    "title": "Invalid Program",
                    "level": 4,
                    "credits": 120,
                    "pricing_type": PricingType.FLAT_FEE.value,
                    "flat_fee_in_state": 18000.0
                    # Missing flat_fee_out_of_state - should fail
                }
            ],
            "athletics": [],
            "extracurriculars": []
        }

        response = test_client.post("/api/v1/university", json=university_data)

        # Should succeed - partial fees are allowed
        assert response.status_code == 201
        data = response.json()
        program = data["programs"][0]
        assert program["flat_fee_in_state"] == 18000.0
        assert program["flat_fee_out_of_state"] is None  # Will use pricing rules

    def test_validation_invalid_pricing_type(self, test_client, mock_superuser):
        """Test that validation fails with invalid pricing type."""
        university_data = {
            "created_by": str(mock_superuser.id),
            "s_card_id": 99998,
            "name": "Another Invalid University",
            "version": "1.0",
            "website": "https://invalid2.edu",
            "latitude": 40.0,
            "longitude": -74.0,
            "address": "Invalid2 St",
            "city": "Invalid2 City",
            "state": "XX",
            "region": "Invalid2",
            "division": "Invalid2",
            "ownership": "public",
            "programs": [
                {
                    "title": "Invalid Program Type",
                    "level": 4,
                    "credits": 120,
                    "pricing_type": "INVALID_PRICING_TYPE"  # Invalid type
                }
            ],
            "athletics": [],
            "extracurriculars": []
        }

        response = test_client.post("/api/v1/university", json=university_data)

        # Should fail validation
        assert response.status_code == 422  # Pydantic validation error
        error_detail = response.json()["detail"]
        assert any("pricing_type" in str(error) for error in error_detail)

    def test_mixed_pricing_types_in_programs(self, test_client, mock_superuser):
        """Test university with programs using different pricing types."""
        university_data = {
            "id": str(uuid.uuid4()),  # Required for university creation
            "created_by": str(mock_superuser.id),
            "s_card_id": 11111,
            "name": "Mixed Pricing University",
            "version": "1.0",
            "website": "https://mixed.edu",
            "latitude": 40.7128,
            "longitude": -74.0060,
            "address": "123 Mixed St",
            "city": "Mixed City",
            "state": "NY",
            "region": "Mixed",
            "division": "Mixed Division",
            "ownership": "public",
            "programs": [
                {
                    "title": "Flat Fee Program",
                    "level": 4,
                    "credits": 120,
                    "pricing_type": PricingType.FLAT_FEE.value,
                    "flat_fee_in_state": 20000.0,
                    "flat_fee_out_of_state": 32000.0
                },
                {
                    "title": "Credit Based Program",
                    "level": 4,
                    "credits": 128,
                    "pricing_type": PricingType.CREDIT_BASED.value
                },
                {
                    "title": "Unknown Pricing Program",
                    "level": 2,
                    "credits": 60,
                    "pricing_type": PricingType.UNKNOWN.value
                }
            ],
            "athletics": [],
            "extracurriculars": []
        }

        response = test_client.post("/api/v1/university", json=university_data)

        assert response.status_code == 201
        data = response.json()
        programs = data["programs"]
        assert len(programs) == 3

        # Verify each program has correct pricing
        flat_fee_prog = next(p for p in programs if p["title"] == "Flat Fee Program")
        assert flat_fee_prog["pricing_type"] == PricingType.FLAT_FEE.value
        assert flat_fee_prog["flat_fee_in_state"] == 20000.0
        assert flat_fee_prog["flat_fee_out_of_state"] == 32000.0

        credit_prog = next(p for p in programs if p["title"] == "Credit Based Program")
        assert credit_prog["pricing_type"] == PricingType.CREDIT_BASED.value
        assert credit_prog["flat_fee_in_state"] is None
        assert credit_prog["flat_fee_out_of_state"] is None

        unknown_prog = next(p for p in programs if p["title"] == "Unknown Pricing Program")
        assert unknown_prog["pricing_type"] == PricingType.UNKNOWN.value
        assert unknown_prog["flat_fee_in_state"] is None
        assert unknown_prog["flat_fee_out_of_state"] is None

    def test_program_pricing_change_from_credit_to_flat_fee(self, test_client, test_db_session, sample_university):
        """Test changing program pricing from credit-based to flat fee."""
        # Create initial credit-based program
        program = Program(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            title="Program To Change",
            level=4,
            credits=120,
            pricing_type=PricingType.CREDIT_BASED.value
        )
        test_db_session.add(program)
        test_db_session.commit()

        # Update to flat fee pricing
        update_data = self._get_base_university_update_data(sample_university)
        update_data.update({
            "programs": [
                {
                    "id": str(program.id),
                    "title": "Program To Change",
                    "level": 4,
                    "credits": 120,
                    "pricing_type": PricingType.FLAT_FEE.value,
                    "flat_fee_in_state": 19000.0,
                    "flat_fee_out_of_state": 31000.0
                }
            ],
            "athletics": [],
            "extracurriculars": []
        })

        response = test_client.put(f"/api/v1/university/{sample_university.id}", json=update_data)

        assert response.status_code == 200
        data = response.json()

        # Verify the pricing type change
        updated_program = data["programs"][0]
        assert updated_program["pricing_type"] == PricingType.FLAT_FEE.value
        assert updated_program["flat_fee_in_state"] == 19000.0
        assert updated_program["flat_fee_out_of_state"] == 31000.0

    def test_program_pricing_change_from_flat_fee_to_credit(self, test_client, test_db_session, sample_university):
        """Test changing program pricing from flat fee to credit-based."""
        # Create initial flat fee program
        program = Program(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            title="Flat Fee To Credit",
            level=4,
            credits=120,
            pricing_type=PricingType.FLAT_FEE.value,
            flat_fee_in_state=20000.0,
            flat_fee_out_of_state=35000.0
        )
        test_db_session.add(program)
        test_db_session.commit()

        # Update to credit-based pricing
        update_data = self._get_base_university_update_data(sample_university)
        update_data.update({
            "programs": [
                {
                    "id": str(program.id),
                    "title": "Flat Fee To Credit",
                    "level": 4,
                    "credits": 130,  # Updated credits
                    "pricing_type": PricingType.CREDIT_BASED.value,
                    "flat_fee_in_state": None,  # Should be cleared
                    "flat_fee_out_of_state": None  # Should be cleared
                }
            ],
            "athletics": [],
            "extracurriculars": []
        })

        response = test_client.put(f"/api/v1/university/{sample_university.id}", json=update_data)

        assert response.status_code == 200
        data = response.json()

        # Verify the pricing type change
        updated_program = data["programs"][0]
        assert updated_program["pricing_type"] == PricingType.CREDIT_BASED.value
        assert updated_program["credits"] == 130
        assert updated_program["flat_fee_in_state"] is None
        assert updated_program["flat_fee_out_of_state"] is None


if __name__ == "__main__":
    pytest.main([__file__, "-v"])