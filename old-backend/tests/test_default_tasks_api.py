"""
Unit tests for Default Tasks API endpoint.
"""
import json
import pytest
from unittest.mock import patch, mock_open
from uuid import uuid4
from sqlalchemy import create_engine
from sqlmodel import SQLModel, Session
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.api.routes.counselor.default_tasks import populate_default_tasks, get_default_tasks_status
from app.cruds.task_category import create_task_category
from app.cruds.task_type import create_task_type
from app.models.counselor.task_category import TaskCategory
from app.models.counselor.task_type import TaskType
from app.models.user import User
from app.schemas.counselor.task_category import TaskCategoryCreate
from app.schemas.counselor.task_type import TaskTypeCreate


@pytest.fixture(scope="function")
def test_db():
    """Create a test database session."""
    engine = create_engine("sqlite:///:memory:", echo=False)
    SQLModel.metadata.create_all(engine)
    session = Session(engine)
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def sample_user(test_db):
    """Create a sample user for testing."""
    user = User(
        id=uuid4(),
        email="test@example.com",
        name="Test User"
    )
    test_db.add(user)
    test_db.commit()
    test_db.refresh(user)
    return user


@pytest.fixture
def mock_json_data():
    """Mock JSON data for default tasks."""
    return {
        "task_categories": [
            {
                "name": "Academic Preparation",
                "description": "Tasks related to academic readiness and coursework",
                "config": {
                    "priority": "high",
                    "timeline": "ongoing"
                }
            },
            {
                "name": "Standardized Testing",
                "description": "SAT, ACT, and other standardized test preparation",
                "config": {
                    "priority": "high",
                    "timeline": "junior-senior year"
                }
            }
        ],
        "task_types": [
            {
                "category_name": "Academic Preparation",
                "name": "Course Selection",
                "description": "Choose appropriate courses for college preparation",
                "config": {
                    "difficulty": "medium",
                    "estimated_hours": 5
                }
            },
            {
                "category_name": "Standardized Testing",
                "name": "SAT Preparation",
                "description": "Prepare for SAT exam",
                "config": {
                    "difficulty": "high",
                    "estimated_hours": 60
                }
            }
        ],
        "default_tasks": [
            {
                "title": "Take Advanced Placement (AP) Courses",
                "description": "Enroll in AP courses to demonstrate academic rigor",
                "task_type_name": "Course Selection",
                "status": "pending"
            },
            {
                "title": "Take SAT Practice Tests",
                "description": "Complete multiple SAT practice tests",
                "task_type_name": "SAT Preparation",
                "status": "pending"
            }
        ]
    }


@pytest.mark.asyncio
class TestDefaultTasksAPI:
    """Test cases for Default Tasks API endpoints."""

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_populate_default_tasks_success(self, mock_exists, mock_file, test_db, sample_user, mock_json_data):
        """Test successful population of default tasks."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Call the function
        result = await populate_default_tasks(current_user=sample_user, db=test_db)
        
        # Assertions
        assert result["message"] == "Default tasks populated successfully"
        assert result["user_id"] == sample_user.id
        assert result["created_tasks_count"] == 2
        assert "created_categories_count" in result
        assert "created_task_types_count" in result

    @patch('pathlib.Path.exists')
    async def test_populate_default_tasks_file_not_found(self, mock_exists, test_db, sample_user):
        """Test populate_default_tasks when JSON file doesn't exist."""
        # Setup mock
        mock_exists.return_value = False
        
        # Call the function and expect exception
        with pytest.raises(HTTPException) as exc_info:
            await populate_default_tasks(current_user=sample_user, db=test_db)
        
        assert exc_info.value.status_code == 500
        assert "Default tasks JSON file not found" in str(exc_info.value.detail)

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_populate_default_tasks_json_parse_error(self, mock_exists, mock_file, test_db, sample_user):
        """Test populate_default_tasks with invalid JSON."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = "invalid json"
        
        # Call the function and expect exception
        with pytest.raises(HTTPException) as exc_info:
            await populate_default_tasks(current_user=sample_user, db=test_db)
        
        assert exc_info.value.status_code == 500
        assert "Failed to populate default tasks" in str(exc_info.value.detail)

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_populate_default_tasks_with_existing_categories(self, mock_exists, mock_file, test_db, sample_user, mock_json_data):
        """Test populate_default_tasks when some categories already exist."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Create existing category
        existing_category_data = TaskCategoryCreate(
            name="Academic Preparation",
            description="Existing category",
            config={"priority": "medium"}
        )
        create_task_category(test_db, existing_category_data)
        
        # Call the function
        result = await populate_default_tasks(current_user=sample_user, db=test_db)
        
        # Assertions
        assert result["message"] == "Default tasks populated successfully"
        assert result["created_tasks_count"] == 2
        # Should still create tasks even with existing categories

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_get_default_tasks_status_all_exist(self, mock_exists, mock_file, test_db, mock_json_data):
        """Test get_default_tasks_status when all categories and types exist."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Create existing categories and types
        for cat_data in mock_json_data["task_categories"]:
            category = create_task_category(test_db, TaskCategoryCreate(**cat_data))
            
            # Create types for this category
            for type_data in mock_json_data["task_types"]:
                if type_data["category_name"] == cat_data["name"]:
                    type_create_data = {
                        "category_id": category.id,
                        "name": type_data["name"],
                        "description": type_data["description"],
                        "config": type_data["config"]
                    }
                    create_task_type(test_db, TaskTypeCreate(**type_create_data))
        
        # Call the function
        result = await get_default_tasks_status(db=test_db)
        
        # Assertions
        assert result["categories"]["total"] == 2
        assert result["categories"]["existing"] == 2
        assert result["task_types"]["total"] == 2
        assert result["task_types"]["existing"] == 2
        assert result["default_tasks"]["total"] == 2
        assert result["is_ready"] is True

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_get_default_tasks_status_partial_exist(self, mock_exists, mock_file, test_db, mock_json_data):
        """Test get_default_tasks_status when some categories exist."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Create only one category
        category_data = TaskCategoryCreate(**mock_json_data["task_categories"][0])
        create_task_category(test_db, category_data)
        
        # Call the function
        result = await get_default_tasks_status(db=test_db)
        
        # Assertions
        assert result["categories"]["total"] == 2
        assert result["categories"]["existing"] == 1
        assert result["task_types"]["total"] == 2
        assert result["task_types"]["existing"] == 0  # No types created
        assert result["is_ready"] is False

    @patch('pathlib.Path.exists')
    async def test_get_default_tasks_status_file_not_found(self, mock_exists, test_db):
        """Test get_default_tasks_status when JSON file doesn't exist."""
        # Setup mock
        mock_exists.return_value = False
        
        # Call the function
        result = await get_default_tasks_status(db=test_db)
        
        # Assertions
        assert result["status"] == "json_file_not_found"

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_get_default_tasks_status_json_parse_error(self, mock_exists, mock_file, test_db):
        """Test get_default_tasks_status with invalid JSON."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = "invalid json"
        
        # Call the function and expect exception
        with pytest.raises(HTTPException) as exc_info:
            await get_default_tasks_status(db=test_db)
        
        assert exc_info.value.status_code == 500
        assert "Failed to check status" in str(exc_info.value.detail)

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_populate_default_tasks_idempotent(self, mock_exists, mock_file, test_db, sample_user, mock_json_data):
        """Test that populate_default_tasks is idempotent (can be run multiple times)."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Call the function twice
        result1 = await populate_default_tasks(current_user=sample_user, db=test_db)
        result2 = await populate_default_tasks(current_user=sample_user, db=test_db)
        
        # Both calls should succeed
        assert result1["message"] == "Default tasks populated successfully"
        assert result2["message"] == "Default tasks populated successfully"
        
        # Second call should create tasks even if categories/types exist
        assert result2["created_tasks_count"] == 2

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_populate_default_tasks_creates_all_relationships(self, mock_exists, mock_file, test_db, sample_user, mock_json_data):
        """Test that all relationships are properly created."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Call the function
        result = await populate_default_tasks(current_user=sample_user, db=test_db)
        
        # Verify categories were created
        categories = test_db.query(TaskCategory).all()
        assert len(categories) >= 2
        
        # Verify task types were created
        task_types = test_db.query(TaskType).all()
        assert len(task_types) >= 2
        
        # Verify task types are linked to categories
        for task_type in task_types:
            assert task_type.category_id is not None
            category = test_db.query(TaskCategory).filter(TaskCategory.id == task_type.category_id).first()
            assert category is not None

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_populate_default_tasks_handles_missing_task_type(self, mock_exists, mock_file, test_db, sample_user):
        """Test populate_default_tasks handles missing task type gracefully."""
        # Mock data with task referencing non-existent task type
        invalid_json_data = {
            "task_categories": [
                {
                    "name": "Test Category",
                    "description": "Test category",
                    "config": {}
                }
            ],
            "task_types": [
                {
                    "category_name": "Test Category",
                    "name": "Test Type",
                    "description": "Test type",
                    "config": {}
                }
            ],
            "default_tasks": [
                {
                    "title": "Test Task",
                    "description": "Test task",
                    "task_type_name": "Non-existent Type",
                    "status": "pending"
                }
            ]
        }
        
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(invalid_json_data)
        
        # Call the function and expect exception
        with pytest.raises(HTTPException) as exc_info:
            await populate_default_tasks(current_user=sample_user, db=test_db)
        
        assert exc_info.value.status_code == 500
        assert "Failed to populate default tasks" in str(exc_info.value.detail)


@pytest.mark.asyncio
class TestDefaultTasksAPIIntegration:
    """Integration tests for Default Tasks API."""

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_full_workflow_populate_and_check_status(self, mock_exists, mock_file, test_db, sample_user, mock_json_data):
        """Test full workflow: populate tasks then check status."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Check initial status
        initial_status = await get_default_tasks_status(db=test_db)
        assert initial_status["categories"]["existing"] == 0
        assert initial_status["task_types"]["existing"] == 0
        assert initial_status["is_ready"] is False
        
        # Populate default tasks
        populate_result = await populate_default_tasks(current_user=sample_user, db=test_db)
        assert populate_result["message"] == "Default tasks populated successfully"
        
        # Check status after population
        final_status = await get_default_tasks_status(db=test_db)
        assert final_status["categories"]["existing"] == 2
        assert final_status["task_types"]["existing"] == 2
        assert final_status["is_ready"] is True

    @patch('builtins.open', new_callable=mock_open)
    @patch('pathlib.Path.exists')
    async def test_multiple_users_populate_tasks(self, mock_exists, mock_file, test_db, mock_json_data):
        """Test that multiple users can populate their own tasks."""
        # Setup mocks
        mock_exists.return_value = True
        mock_file.return_value.read.return_value = json.dumps(mock_json_data)
        
        # Create two users
        user1 = User(id=uuid4(), email="user1@example.com", name="User 1")
        user2 = User(id=uuid4(), email="user2@example.com", name="User 2")
        test_db.add(user1)
        test_db.add(user2)
        test_db.commit()
        test_db.refresh(user1)
        test_db.refresh(user2)
        
        # Both users populate tasks
        result1 = await populate_default_tasks(current_user=user1, db=test_db)
        result2 = await populate_default_tasks(current_user=user2, db=test_db)
        
        # Both should succeed
        assert result1["user_id"] == user1.id
        assert result2["user_id"] == user2.id
        assert result1["created_tasks_count"] == 2
        assert result2["created_tasks_count"] == 2
        
        # Categories and types should be shared, but tasks are per user
        categories = test_db.query(TaskCategory).all()
        task_types = test_db.query(TaskType).all()
        assert len(categories) == 2  # Shared
        assert len(task_types) == 2  # Shared