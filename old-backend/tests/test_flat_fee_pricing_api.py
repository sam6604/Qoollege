"""
HTTP API tests for FlatFeePricingRule endpoints.

Tests the actual HTTP endpoints for:
- Creating, reading, updating, deleting flat fee pricing rules
- Default and degree-specific pricing rules
- Authentication and authorization
- Validation and error handling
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
from app.models.university import University
from app.models.user import User
from app.constants.user_role import UserRole
from app.models.pricing_rules import FlatFeePricingRule, DesignationType
from app.api.deps import get_db, get_current_user


class TestFlatFeePricingRuleHTTPAPI:
    """Test FlatFeePricingRule HTTP API endpoints."""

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
    def mock_regular_user(self):
        """Create a mock regular user (not authorized)."""
        user = Mock()
        user.id = uuid.uuid4()
        user.email = "user@test.com"
        user.name = "Regular User"
        user.roles = []  # No special roles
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
    def unauthorized_client(self, test_db_session, mock_regular_user):
        """Create a test client with unauthorized user."""
        def override_get_db():
            try:
                yield test_db_session
            finally:
                pass

        def override_get_current_user():
            return mock_regular_user

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_user] = override_get_current_user

        with TestClient(app) as client:
            yield client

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

    def test_create_default_flat_fee_pricing_rule(self, test_client, sample_university):
        """Test creating a default flat fee pricing rule via API."""
        rule_data = {
            "university_id": str(sample_university.id),
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 30000.0
        }

        response = test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)

        assert response.status_code == 200
        data = response.json()
        assert data["university_id"] == str(sample_university.id)
        assert data["designation"] is None  # Default rule
        assert data["flat_fee_in_state"] == 18000.0
        assert data["flat_fee_out_of_state"] == 30000.0
        assert "id" in data

    def test_create_default_rule_duplicate_error(self, test_client, sample_university):
        """Test that creating duplicate default rule returns error."""
        rule_data = {
            "university_id": str(sample_university.id),
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 30000.0
        }

        # First creation should succeed
        response1 = test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)
        assert response1.status_code == 200

        # Second creation should fail
        response2 = test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)
        assert response2.status_code == 400
        assert "already exists" in response2.json()["detail"].lower()

    def test_get_default_flat_fee_pricing_rule(self, test_client, sample_university):
        """Test retrieving a default flat fee pricing rule."""
        # First create a rule
        rule_data = {
            "university_id": str(sample_university.id),
            "flat_fee_in_state": 20000.0,
            "flat_fee_out_of_state": 35000.0
        }
        create_response = test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)
        assert create_response.status_code == 200

        # Then retrieve it
        response = test_client.get(f"/api/v1/flat_fee_pricing_rules/default?university_id={sample_university.id}")
        assert response.status_code == 200

        data = response.json()
        assert data["university_id"] == str(sample_university.id)
        assert data["designation"] is None
        assert data["flat_fee_in_state"] == 20000.0
        assert data["flat_fee_out_of_state"] == 35000.0

    def test_get_default_rule_not_found(self, test_client, sample_university):
        """Test retrieving non-existent default rule returns 404."""
        response = test_client.get(f"/api/v1/flat_fee_pricing_rules/default?university_id={sample_university.id}")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_update_default_flat_fee_pricing_rule(self, test_client, sample_university):
        """Test updating a default flat fee pricing rule."""
        # Create initial rule
        rule_data = {
            "university_id": str(sample_university.id),
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 30000.0
        }
        test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)

        # Update the rule
        update_data = {
            "flat_fee_in_state": 22000.0,
            "flat_fee_out_of_state": 38000.0
        }
        response = test_client.put(
            f"/api/v1/flat_fee_pricing_rules/default?university_id={sample_university.id}",
            json=update_data
        )

        assert response.status_code == 200
        data = response.json()
        assert data["flat_fee_in_state"] == 22000.0
        assert data["flat_fee_out_of_state"] == 38000.0

    def test_create_degree_specific_override(self, test_client, sample_university):
        """Test creating a degree-specific flat fee pricing override."""
        rule_data = {
            "university_id": str(sample_university.id),
            "designation": DesignationType.BACHELORS.value,
            "flat_fee_in_state": 25000.0,
            "flat_fee_out_of_state": 40000.0
        }

        response = test_client.post("/api/v1/flat_fee_pricing_rules/overrides", json=rule_data)

        assert response.status_code == 200
        data = response.json()
        assert data["university_id"] == str(sample_university.id)
        assert data["designation"] == DesignationType.BACHELORS.value
        assert data["flat_fee_in_state"] == 25000.0
        assert data["flat_fee_out_of_state"] == 40000.0

    def test_create_override_invalid_designation(self, test_client, sample_university):
        """Test creating override with invalid designation returns error."""
        rule_data = {
            "university_id": str(sample_university.id),
            "designation": "INVALID_DESIGNATION",
            "flat_fee_in_state": 25000.0,
            "flat_fee_out_of_state": 40000.0
        }

        response = test_client.post("/api/v1/flat_fee_pricing_rules/overrides", json=rule_data)
        assert response.status_code == 422  # Pydantic validation error
        assert "designation" in str(response.json()["detail"]).lower()

    def test_get_degree_specific_overrides(self, test_client, sample_university):
        """Test retrieving all degree-specific overrides for a university."""
        # Create multiple overrides
        designations = [DesignationType.BACHELORS.value, DesignationType.MASTERS.value]
        for i, designation in enumerate(designations):
            rule_data = {
                "university_id": str(sample_university.id),
                "designation": designation,
                "flat_fee_in_state": 20000.0 + (i * 5000),
                "flat_fee_out_of_state": 35000.0 + (i * 8000)
            }
            response = test_client.post("/api/v1/flat_fee_pricing_rules/overrides", json=rule_data)
            assert response.status_code == 200

        # Retrieve all overrides
        response = test_client.get(f"/api/v1/flat_fee_pricing_rules/overrides?university_id={sample_university.id}")
        assert response.status_code == 200

        data = response.json()
        assert data["total"] == 2
        assert len(data["results"]) == 2

        designations_returned = [rule["designation"] for rule in data["results"]]
        assert DesignationType.BACHELORS.value in designations_returned
        assert DesignationType.MASTERS.value in designations_returned

    def test_update_degree_specific_override(self, test_client, sample_university):
        """Test updating a degree-specific pricing override."""
        # Create initial override
        rule_data = {
            "university_id": str(sample_university.id),
            "designation": DesignationType.BACHELORS.value,
            "flat_fee_in_state": 20000.0,
            "flat_fee_out_of_state": 35000.0
        }
        test_client.post("/api/v1/flat_fee_pricing_rules/overrides", json=rule_data)

        # Update the override
        update_data = {
            "flat_fee_in_state": 28000.0,
            "flat_fee_out_of_state": 42000.0
        }
        response = test_client.put(
            f"/api/v1/flat_fee_pricing_rules/overrides/{DesignationType.BACHELORS.value}?university_id={sample_university.id}",
            json=update_data
        )

        assert response.status_code == 200
        data = response.json()
        assert data["flat_fee_in_state"] == 28000.0
        assert data["flat_fee_out_of_state"] == 42000.0

    def test_delete_degree_specific_override(self, test_client, sample_university):
        """Test deleting a degree-specific pricing override."""
        # Create initial override
        rule_data = {
            "university_id": str(sample_university.id),
            "designation": DesignationType.MASTERS.value,
            "flat_fee_in_state": 30000.0,
            "flat_fee_out_of_state": 45000.0
        }
        test_client.post("/api/v1/flat_fee_pricing_rules/overrides", json=rule_data)

        # Delete the override
        response = test_client.delete(
            f"/api/v1/flat_fee_pricing_rules/overrides/{DesignationType.MASTERS.value}?university_id={sample_university.id}"
        )

        assert response.status_code == 200
        assert "deleted successfully" in response.json()["detail"].lower()

        # Verify it's deleted by trying to update it
        update_response = test_client.put(
            f"/api/v1/flat_fee_pricing_rules/overrides/{DesignationType.MASTERS.value}?university_id={sample_university.id}",
            json={"flat_fee_in_state": 25000.0}
        )
        assert update_response.status_code == 404

    def test_university_not_found_error(self, test_client):
        """Test that non-existent university returns 404."""
        fake_university_id = uuid.uuid4()
        rule_data = {
            "university_id": str(fake_university_id),
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 30000.0
        }

        response = test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_unauthorized_access_denied(self, unauthorized_client, sample_university):
        """Test that unauthorized users cannot access endpoints."""
        rule_data = {
            "university_id": str(sample_university.id),
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 30000.0
        }

        response = unauthorized_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)
        assert response.status_code == 403
        assert "not authenticated" in response.json()["detail"].lower()

    def test_validation_negative_fees(self, test_client, sample_university):
        """Test validation rejects negative fee amounts."""
        rule_data = {
            "university_id": str(sample_university.id),
            "flat_fee_in_state": -1000.0,  # Negative fee
            "flat_fee_out_of_state": 30000.0
        }

        response = test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)
        assert response.status_code == 422  # Validation error

    def test_partial_update_only_in_state_fee(self, test_client, sample_university):
        """Test partial update of only in-state fee."""
        # Create initial rule
        rule_data = {
            "university_id": str(sample_university.id),
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 30000.0
        }
        test_client.post("/api/v1/flat_fee_pricing_rules/default", json=rule_data)

        # Update only in-state fee
        update_data = {"flat_fee_in_state": 25000.0}
        response = test_client.put(
            f"/api/v1/flat_fee_pricing_rules/default?university_id={sample_university.id}",
            json=update_data
        )

        assert response.status_code == 200
        data = response.json()
        assert data["flat_fee_in_state"] == 25000.0
        assert data["flat_fee_out_of_state"] == 30000.0  # Unchanged


if __name__ == "__main__":
    pytest.main([__file__, "-v"])