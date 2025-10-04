"""
Unit tests for TaskCategory CRUD operations.
"""
import pytest
from uuid import uuid4
from sqlalchemy import create_engine
from sqlmodel import SQLModel, Session

from app.cruds.task_category import (
    task_category,
    get_task_category_by_name,
    create_task_category
)
from app.models.counselor.task_category import TaskCategory
from app.schemas.counselor.task_category import TaskCategoryCreate, TaskCategoryUpdate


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
def sample_task_category_data():
    """Sample task category data for testing."""
    return {
        "name": "Academic Preparation",
        "description": "Tasks related to academic readiness and coursework",
        "config": {
            "priority": "high",
            "timeline": "ongoing"
        }
    }


@pytest.fixture
def sample_task_category_create(sample_task_category_data):
    """Sample TaskCategoryCreate schema."""
    return TaskCategoryCreate(**sample_task_category_data)


class TestTaskCategoryCRUD:
    """Test cases for TaskCategory CRUD operations."""

    def test_create_task_category(self, test_db, sample_task_category_create):
        """Test creating a new task category."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Assertions
        assert created_category.id is not None
        assert created_category.name == sample_task_category_create.name
        assert created_category.description == sample_task_category_create.description
        assert created_category.config == sample_task_category_create.config
        assert created_category.created_at is not None
        assert created_category.updated_at is not None

    def test_get_task_category_by_id(self, test_db, sample_task_category_create):
        """Test retrieving a task category by ID."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Retrieve by ID
        retrieved_category = task_category.get(test_db, id=created_category.id)
        
        # Assertions
        assert retrieved_category is not None
        assert retrieved_category.id == created_category.id
        assert retrieved_category.name == created_category.name
        assert retrieved_category.description == created_category.description

    def test_get_task_category_by_name(self, test_db, sample_task_category_create):
        """Test retrieving a task category by name."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Retrieve by name
        retrieved_category = task_category.get_by_name(test_db, name=created_category.name)
        
        # Assertions
        assert retrieved_category is not None
        assert retrieved_category.id == created_category.id
        assert retrieved_category.name == created_category.name

    def test_get_nonexistent_task_category_by_id(self, test_db):
        """Test retrieving a non-existent task category by ID."""
        non_existent_id = uuid4()
        retrieved_category = task_category.get(test_db, id=non_existent_id)
        assert retrieved_category is None

    def test_get_nonexistent_task_category_by_name(self, test_db):
        """Test retrieving a non-existent task category by name."""
        retrieved_category = task_category.get_by_name(test_db, name="Non-existent Category")
        assert retrieved_category is None

    def test_update_task_category(self, test_db, sample_task_category_create):
        """Test updating a task category."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Update data
        update_data = TaskCategoryUpdate(
            name="Updated Academic Preparation",
            description="Updated description for academic tasks",
            config={"priority": "medium", "timeline": "semester"}
        )
        
        # Update task category
        updated_category = task_category.update(test_db, db_obj=created_category, obj_in=update_data)
        
        # Assertions
        assert updated_category.id == created_category.id
        assert updated_category.name == update_data.name
        assert updated_category.description == update_data.description
        assert updated_category.config == update_data.config

    def test_delete_task_category(self, test_db, sample_task_category_create):
        """Test deleting a task category."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        category_id = created_category.id
        
        # Delete task category
        deleted_category = task_category.remove(test_db, id=category_id)
        
        # Assertions
        assert deleted_category.id == category_id
        
        # Verify deletion
        retrieved_category = task_category.get(test_db, id=category_id)
        assert retrieved_category is None

    def test_get_multi_task_categories(self, test_db):
        """Test retrieving multiple task categories."""
        # Create multiple task categories
        categories_data = [
            TaskCategoryCreate(name="Category 1", description="First category"),
            TaskCategoryCreate(name="Category 2", description="Second category"),
            TaskCategoryCreate(name="Category 3", description="Third category"),
        ]
        
        created_categories = []
        for category_data in categories_data:
            created_category = task_category.create(test_db, obj_in=category_data)
            created_categories.append(created_category)
        
        # Retrieve multiple categories
        retrieved_categories = task_category.get_multi(test_db, skip=0, limit=10)
        
        # Assertions
        assert len(retrieved_categories) == 3
        retrieved_names = [cat.name for cat in retrieved_categories]
        for created_cat in created_categories:
            assert created_cat.name in retrieved_names

    def test_partial_update_task_category(self, test_db, sample_task_category_create):
        """Test partial update of a task category."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Partial update - only name
        update_data = TaskCategoryUpdate(name="Partially Updated Category")
        
        # Update task category
        updated_category = task_category.update(test_db, db_obj=created_category, obj_in=update_data)
        
        # Assertions
        assert updated_category.name == "Partially Updated Category"
        assert updated_category.description == created_category.description  # Should remain unchanged
        assert updated_category.config == created_category.config  # Should remain unchanged


class TestTaskCategoryHelperFunctions:
    """Test cases for TaskCategory helper functions."""

    def test_get_task_category_by_name_helper(self, test_db, sample_task_category_create):
        """Test the get_task_category_by_name helper function."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Use helper function
        retrieved_category = get_task_category_by_name(test_db, name=created_category.name)
        
        # Assertions
        assert retrieved_category is not None
        assert retrieved_category.id == created_category.id
        assert retrieved_category.name == created_category.name

    def test_create_task_category_helper(self, test_db, sample_task_category_create):
        """Test the create_task_category helper function."""
        # Use helper function
        created_category = create_task_category(test_db, sample_task_category_create)
        
        # Assertions
        assert created_category.id is not None
        assert created_category.name == sample_task_category_create.name
        assert created_category.description == sample_task_category_create.description
        assert created_category.config == sample_task_category_create.config


class TestTaskCategoryValidation:
    """Test cases for TaskCategory validation and edge cases."""

    def test_create_task_category_with_minimal_data(self, test_db):
        """Test creating a task category with minimal required data."""
        minimal_data = TaskCategoryCreate(name="Minimal Category")
        
        created_category = task_category.create(test_db, obj_in=minimal_data)
        
        assert created_category.name == "Minimal Category"
        assert created_category.description is None
        assert created_category.config == {}

    def test_create_task_category_with_empty_config(self, test_db):
        """Test creating a task category with empty config."""
        category_data = TaskCategoryCreate(
            name="Empty Config Category",
            description="Category with empty config",
            config={}
        )
        
        created_category = task_category.create(test_db, obj_in=category_data)
        
        assert created_category.config == {}

    def test_create_duplicate_task_category_names(self, test_db, sample_task_category_create):
        """Test that duplicate category names can be created (if no unique constraint)."""
        # Create first category
        first_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Create second category with same name
        second_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Both should be created (assuming no unique constraint on name)
        assert first_category.id != second_category.id
        assert first_category.name == second_category.name

    def test_update_task_category_with_none_values(self, test_db, sample_task_category_create):
        """Test updating a task category with None values."""
        # Create task category
        created_category = task_category.create(test_db, obj_in=sample_task_category_create)
        
        # Update with None values (should not change existing values)
        update_data = TaskCategoryUpdate(
            name=None,
            description=None,
            config=None
        )
        
        updated_category = task_category.update(test_db, db_obj=created_category, obj_in=update_data)
        
        # Values should remain unchanged
        assert updated_category.name == created_category.name
        assert updated_category.description == created_category.description
        assert updated_category.config == created_category.config