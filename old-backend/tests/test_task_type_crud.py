"""
Unit tests for TaskType CRUD operations.
"""
import pytest
from uuid import uuid4
from sqlalchemy import create_engine
from sqlmodel import SQLModel, Session

from app.cruds.task_type import (
    task_type,
    get_task_type_by_name_and_category,
    create_task_type
)
from app.cruds.task_category import create_task_category
from app.models.counselor.task_category import TaskCategory
from app.models.counselor.task_type import TaskType
from app.schemas.counselor.task_category import TaskCategoryCreate
from app.schemas.counselor.task_type import TaskTypeCreate, TaskTypeUpdate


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
def sample_task_category(test_db):
    """Create a sample task category for testing."""
    category_data = TaskCategoryCreate(
        name="Academic Preparation",
        description="Tasks related to academic readiness"
    )
    return create_task_category(test_db, category_data)


@pytest.fixture
def sample_task_type_data():
    """Sample task type data for testing."""
    return {
        "name": "Course Selection",
        "description": "Choose appropriate courses for college preparation",
        "config": {
            "difficulty": "medium",
            "estimated_hours": 5
        }
    }


@pytest.fixture
def sample_task_type_create(sample_task_category, sample_task_type_data):
    """Sample TaskTypeCreate schema."""
    return TaskTypeCreate(
        category_id=sample_task_category.id,
        **sample_task_type_data
    )


class TestTaskTypeCRUD:
    """Test cases for TaskType CRUD operations."""

    def test_create_task_type(self, test_db, sample_task_type_create):
        """Test creating a new task type."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Assertions
        assert created_type.id is not None
        assert created_type.category_id == sample_task_type_create.category_id
        assert created_type.name == sample_task_type_create.name
        assert created_type.description == sample_task_type_create.description
        assert created_type.config == sample_task_type_create.config
        assert created_type.created_at is not None
        assert created_type.updated_at is not None

    def test_get_task_type_by_id(self, test_db, sample_task_type_create):
        """Test retrieving a task type by ID."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Retrieve by ID
        retrieved_type = task_type.get(test_db, id=created_type.id)
        
        # Assertions
        assert retrieved_type is not None
        assert retrieved_type.id == created_type.id
        assert retrieved_type.name == created_type.name
        assert retrieved_type.category_id == created_type.category_id

    def test_get_task_type_by_name_and_category(self, test_db, sample_task_type_create, sample_task_category):
        """Test retrieving a task type by name and category."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Retrieve by name and category
        retrieved_type = task_type.get_by_name_and_category(
            test_db, 
            name=created_type.name, 
            category_id=sample_task_category.id
        )
        
        # Assertions
        assert retrieved_type is not None
        assert retrieved_type.id == created_type.id
        assert retrieved_type.name == created_type.name
        assert retrieved_type.category_id == sample_task_category.id

    def test_get_nonexistent_task_type_by_id(self, test_db):
        """Test retrieving a non-existent task type by ID."""
        non_existent_id = uuid4()
        retrieved_type = task_type.get(test_db, id=non_existent_id)
        assert retrieved_type is None

    def test_get_nonexistent_task_type_by_name_and_category(self, test_db, sample_task_category):
        """Test retrieving a non-existent task type by name and category."""
        retrieved_type = task_type.get_by_name_and_category(
            test_db, 
            name="Non-existent Type", 
            category_id=sample_task_category.id
        )
        assert retrieved_type is None

    def test_get_task_types_by_category(self, test_db, sample_task_category):
        """Test retrieving all task types for a specific category."""
        # Create multiple task types for the same category
        type_data_list = [
            TaskTypeCreate(category_id=sample_task_category.id, name="Type 1", description="First type"),
            TaskTypeCreate(category_id=sample_task_category.id, name="Type 2", description="Second type"),
            TaskTypeCreate(category_id=sample_task_category.id, name="Type 3", description="Third type"),
        ]
        
        created_types = []
        for type_data in type_data_list:
            created_type = task_type.create(test_db, obj_in=type_data)
            created_types.append(created_type)
        
        # Retrieve types by category
        retrieved_types = task_type.get_by_category(test_db, category_id=sample_task_category.id)
        
        # Assertions
        assert len(retrieved_types) == 3
        retrieved_names = [t.name for t in retrieved_types]
        for created_type in created_types:
            assert created_type.name in retrieved_names

    def test_update_task_type(self, test_db, sample_task_type_create, sample_task_category):
        """Test updating a task type."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Update data
        update_data = TaskTypeUpdate(
            name="Updated Course Selection",
            description="Updated description for course selection",
            config={"difficulty": "hard", "estimated_hours": 10}
        )
        
        # Update task type
        updated_type = task_type.update(test_db, db_obj=created_type, obj_in=update_data)
        
        # Assertions
        assert updated_type.id == created_type.id
        assert updated_type.name == update_data.name
        assert updated_type.description == update_data.description
        assert updated_type.config == update_data.config
        assert updated_type.category_id == sample_task_category.id  # Should remain unchanged

    def test_delete_task_type(self, test_db, sample_task_type_create):
        """Test deleting a task type."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        type_id = created_type.id
        
        # Delete task type
        deleted_type = task_type.remove(test_db, id=type_id)
        
        # Assertions
        assert deleted_type.id == type_id
        
        # Verify deletion
        retrieved_type = task_type.get(test_db, id=type_id)
        assert retrieved_type is None

    def test_get_multi_task_types(self, test_db, sample_task_category):
        """Test retrieving multiple task types."""
        # Create multiple task types
        type_data_list = [
            TaskTypeCreate(category_id=sample_task_category.id, name="Type A", description="First type"),
            TaskTypeCreate(category_id=sample_task_category.id, name="Type B", description="Second type"),
            TaskTypeCreate(category_id=sample_task_category.id, name="Type C", description="Third type"),
        ]
        
        created_types = []
        for type_data in type_data_list:
            created_type = task_type.create(test_db, obj_in=type_data)
            created_types.append(created_type)
        
        # Retrieve multiple types
        retrieved_types = task_type.get_multi(test_db, skip=0, limit=10)
        
        # Assertions
        assert len(retrieved_types) == 3
        retrieved_names = [t.name for t in retrieved_types]
        for created_type in created_types:
            assert created_type.name in retrieved_names

    def test_has_tasks_method(self, test_db, sample_task_type_create):
        """Test the has_tasks method."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Should have no tasks initially
        assert task_type.has_tasks(test_db, id=created_type.id) is False


class TestTaskTypeHelperFunctions:
    """Test cases for TaskType helper functions."""

    def test_get_task_type_by_name_and_category_helper(self, test_db, sample_task_type_create, sample_task_category):
        """Test the get_task_type_by_name_and_category helper function."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Use helper function
        retrieved_type = get_task_type_by_name_and_category(
            test_db, 
            name=created_type.name, 
            category_id=sample_task_category.id
        )
        
        # Assertions
        assert retrieved_type is not None
        assert retrieved_type.id == created_type.id
        assert retrieved_type.name == created_type.name

    def test_create_task_type_helper(self, test_db, sample_task_type_create):
        """Test the create_task_type helper function."""
        # Use helper function
        created_type = create_task_type(test_db, sample_task_type_create)
        
        # Assertions
        assert created_type.id is not None
        assert created_type.name == sample_task_type_create.name
        assert created_type.description == sample_task_type_create.description
        assert created_type.config == sample_task_type_create.config
        assert created_type.category_id == sample_task_type_create.category_id


class TestTaskTypeValidation:
    """Test cases for TaskType validation and edge cases."""

    def test_create_task_type_with_minimal_data(self, test_db, sample_task_category):
        """Test creating a task type with minimal required data."""
        minimal_data = TaskTypeCreate(
            category_id=sample_task_category.id,
            name="Minimal Type"
        )
        
        created_type = task_type.create(test_db, obj_in=minimal_data)
        
        assert created_type.name == "Minimal Type"
        assert created_type.description is None
        assert created_type.config == {}

    def test_create_task_type_with_empty_config(self, test_db, sample_task_category):
        """Test creating a task type with empty config."""
        type_data = TaskTypeCreate(
            category_id=sample_task_category.id,
            name="Empty Config Type",
            description="Type with empty config",
            config={}
        )
        
        created_type = task_type.create(test_db, obj_in=type_data)
        
        assert created_type.config == {}

    def test_create_task_types_with_same_name_different_categories(self, test_db):
        """Test creating task types with same name but different categories."""
        # Create two categories
        category1_data = TaskCategoryCreate(name="Category 1")
        category2_data = TaskCategoryCreate(name="Category 2")
        
        category1 = create_task_category(test_db, category1_data)
        category2 = create_task_category(test_db, category2_data)
        
        # Create task types with same name but different categories
        type1_data = TaskTypeCreate(category_id=category1.id, name="Same Name Type")
        type2_data = TaskTypeCreate(category_id=category2.id, name="Same Name Type")
        
        created_type1 = task_type.create(test_db, obj_in=type1_data)
        created_type2 = task_type.create(test_db, obj_in=type2_data)
        
        # Both should be created successfully
        assert created_type1.id != created_type2.id
        assert created_type1.name == created_type2.name
        assert created_type1.category_id != created_type2.category_id

    def test_partial_update_task_type(self, test_db, sample_task_type_create):
        """Test partial update of a task type."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Partial update - only name
        update_data = TaskTypeUpdate(name="Partially Updated Type")
        
        # Update task type
        updated_type = task_type.update(test_db, db_obj=created_type, obj_in=update_data)
        
        # Assertions
        assert updated_type.name == "Partially Updated Type"
        assert updated_type.description == created_type.description  # Should remain unchanged
        assert updated_type.config == created_type.config  # Should remain unchanged
        assert updated_type.category_id == created_type.category_id  # Should remain unchanged

    def test_update_task_type_with_none_values(self, test_db, sample_task_type_create):
        """Test updating a task type with None values."""
        # Create task type
        created_type = task_type.create(test_db, obj_in=sample_task_type_create)
        
        # Update with None values (should not change existing values)
        update_data = TaskTypeUpdate(
            name=None,
            description=None,
            config=None
        )
        
        updated_type = task_type.update(test_db, db_obj=created_type, obj_in=update_data)
        
        # Values should remain unchanged
        assert updated_type.name == created_type.name
        assert updated_type.description == created_type.description
        assert updated_type.config == created_type.config
        assert updated_type.category_id == created_type.category_id

    def test_get_task_type_with_invalid_category_id(self, test_db):
        """Test getting task type with invalid category ID."""
        invalid_category_id = uuid4()
        
        retrieved_type = task_type.get_by_name_and_category(
            test_db, 
            name="Any Name", 
            category_id=invalid_category_id
        )
        
        assert retrieved_type is None