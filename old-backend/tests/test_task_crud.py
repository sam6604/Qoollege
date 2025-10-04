"""
Unit tests for Task CRUD operations.
"""
import pytest
from uuid import uuid4
from sqlalchemy import create_engine
from sqlmodel import SQLModel, Session

from app.cruds.task import task, create_task
from app.cruds.task_category import create_task_category
from app.cruds.task_type import create_task_type
from app.models.counselor.task import Task
from app.models.counselor.task_category import TaskCategory
from app.models.counselor.task_type import TaskType
from app.models.user import User
from app.schemas.counselor.task import TaskCreate, TaskUpdate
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
def sample_assignee(test_db):
    """Create a sample assignee user for testing."""
    user = User(
        id=uuid4(),
        email="assignee@example.com",
        name="Assignee User"
    )
    test_db.add(user)
    test_db.commit()
    test_db.refresh(user)
    return user


@pytest.fixture
def sample_task_category(test_db):
    """Create a sample task category for testing."""
    category_data = TaskCategoryCreate(
        name="Academic Preparation",
        description="Tasks related to academic readiness"
    )
    return create_task_category(test_db, category_data)


@pytest.fixture
def sample_task_type(test_db, sample_task_category):
    """Create a sample task type for testing."""
    type_data = TaskTypeCreate(
        category_id=sample_task_category.id,
        name="Course Selection",
        description="Choose appropriate courses"
    )
    return create_task_type(test_db, type_data)


@pytest.fixture
def sample_task_data():
    """Sample task data for testing."""
    return {
        "title": "Take Advanced Placement (AP) Courses",
        "description": "Enroll in AP courses to demonstrate academic rigor",
        "status": "pending"
    }


@pytest.fixture
def sample_task_create(sample_task_type, sample_user, sample_task_data):
    """Sample TaskCreate schema."""
    return TaskCreate(
        type_id=sample_task_type.id,
        assigned_to=sample_user.id,
        **sample_task_data
    )


class TestTaskCRUD:
    """Test cases for Task CRUD operations."""

    def test_create_task(self, test_db, sample_task_create, sample_user):
        """Test creating a new task."""
        # Create task
        created_task = create_task(test_db, sample_task_create, sample_user.id)
        
        # Assertions
        assert created_task.id is not None
        assert created_task.title == sample_task_create.title
        assert created_task.description == sample_task_create.description
        assert created_task.type_id == sample_task_create.type_id
        assert created_task.status == sample_task_create.status
        assert created_task.assigned_by == sample_user.id
        assert created_task.assigned_to == sample_task_create.assigned_to
        assert created_task.created_at is not None
        assert created_task.updated_at is not None

    def test_get_task_by_id(self, test_db, sample_task_create, sample_user):
        """Test retrieving a task by ID."""
        # Create task
        created_task = create_task(test_db, sample_task_create, sample_user.id)
        
        # Retrieve by ID
        retrieved_task = task.get(test_db, id=created_task.id)
        
        # Assertions
        assert retrieved_task is not None
        assert retrieved_task.id == created_task.id
        assert retrieved_task.title == created_task.title
        assert retrieved_task.status == created_task.status

    def test_get_nonexistent_task_by_id(self, test_db):
        """Test retrieving a non-existent task by ID."""
        non_existent_id = uuid4()
        retrieved_task = task.get(test_db, id=non_existent_id)
        assert retrieved_task is None

    def test_get_tasks_by_assignee(self, test_db, sample_task_type, sample_user, sample_assignee):
        """Test retrieving tasks by assignee."""
        # Create tasks for different assignees
        task1_data = TaskCreate(
            title="Task 1",
            type_id=sample_task_type.id,
            status="pending",
            assigned_to=sample_assignee.id
        )
        task2_data = TaskCreate(
            title="Task 2",
            type_id=sample_task_type.id,
            status="pending",
            assigned_to=sample_user.id
        )
        task3_data = TaskCreate(
            title="Task 3",
            type_id=sample_task_type.id,
            status="completed",
            assigned_to=sample_assignee.id
        )
        
        create_task(test_db, task1_data, sample_user.id)
        create_task(test_db, task2_data, sample_user.id)
        create_task(test_db, task3_data, sample_user.id)
        
        # Get tasks by assignee
        assignee_tasks = task.get_by_assignee(test_db, user_id=sample_assignee.id)
        
        # Assertions
        assert len(assignee_tasks) == 2
        task_titles = [t.title for t in assignee_tasks]
        assert "Task 1" in task_titles
        assert "Task 3" in task_titles
        assert "Task 2" not in task_titles

    def test_get_tasks_by_creator(self, test_db, sample_task_type, sample_user, sample_assignee):
        """Test retrieving tasks by creator."""
        # Create tasks with different creators
        task_data = TaskCreate(
            title="Creator Task",
            type_id=sample_task_type.id,
            status="pending",
            assigned_to=sample_assignee.id
        )
        
        created_task = create_task(test_db, task_data, sample_user.id)
        
        # Get tasks by creator
        creator_tasks = task.get_by_creator(test_db, user_id=sample_user.id)
        
        # Assertions
        assert len(creator_tasks) == 1
        assert creator_tasks[0].id == created_task.id
        assert creator_tasks[0].assigned_by == sample_user.id

    def test_get_tasks_by_status(self, test_db, sample_task_type, sample_user):
        """Test retrieving tasks by status."""
        # Create tasks with different statuses
        pending_task_data = TaskCreate(
            title="Pending Task",
            type_id=sample_task_type.id,
            status="pending",
            assigned_to=sample_user.id
        )
        completed_task_data = TaskCreate(
            title="Completed Task",
            type_id=sample_task_type.id,
            status="completed",
            assigned_to=sample_user.id
        )
        in_progress_task_data = TaskCreate(
            title="In Progress Task",
            type_id=sample_task_type.id,
            status="in_progress",
            assigned_to=sample_user.id
        )
        
        create_task(test_db, pending_task_data, sample_user.id)
        create_task(test_db, completed_task_data, sample_user.id)
        create_task(test_db, in_progress_task_data, sample_user.id)
        
        # Get pending tasks
        pending_tasks = task.get_by_status(test_db, status="pending")
        
        # Assertions
        assert len(pending_tasks) == 1
        assert pending_tasks[0].title == "Pending Task"
        assert pending_tasks[0].status == "pending"

    def test_get_tasks_by_type(self, test_db, sample_task_category, sample_user):
        """Test retrieving tasks by type."""
        # Create multiple task types
        type1_data = TaskTypeCreate(category_id=sample_task_category.id, name="Type 1")
        type2_data = TaskTypeCreate(category_id=sample_task_category.id, name="Type 2")
        
        task_type1 = create_task_type(test_db, type1_data)
        task_type2 = create_task_type(test_db, type2_data)
        
        # Create tasks with different types
        task1_data = TaskCreate(
            title="Task Type 1",
            type_id=task_type1.id,
            status="pending",
            assigned_to=sample_user.id
        )
        task2_data = TaskCreate(
            title="Another Task Type 1",
            type_id=task_type1.id,
            status="pending",
            assigned_to=sample_user.id
        )
        task3_data = TaskCreate(
            title="Task Type 2",
            type_id=task_type2.id,
            status="pending",
            assigned_to=sample_user.id
        )
        
        create_task(test_db, task1_data, sample_user.id)
        create_task(test_db, task2_data, sample_user.id)
        create_task(test_db, task3_data, sample_user.id)
        
        # Get tasks by type
        type1_tasks = task.get_by_type(test_db, type_id=task_type1.id)
        
        # Assertions
        assert len(type1_tasks) == 2
        task_titles = [t.title for t in type1_tasks]
        assert "Task Type 1" in task_titles
        assert "Another Task Type 1" in task_titles
        assert "Task Type 2" not in task_titles

    def test_update_task(self, test_db, sample_task_create, sample_user):
        """Test updating a task."""
        # Create task
        created_task = create_task(test_db, sample_task_create, sample_user.id)
        
        # Update data
        update_data = TaskUpdate(
            title="Updated Task Title",
            description="Updated task description",
            status="in_progress"
        )
        
        # Update task
        updated_task = task.update(test_db, db_obj=created_task, obj_in=update_data)
        
        # Assertions
        assert updated_task.id == created_task.id
        assert updated_task.title == update_data.title
        assert updated_task.description == update_data.description
        assert updated_task.status == update_data.status
        assert updated_task.type_id == created_task.type_id  # Should remain unchanged
        assert updated_task.assigned_by == created_task.assigned_by  # Should remain unchanged

    def test_delete_task(self, test_db, sample_task_create, sample_user):
        """Test deleting a task."""
        # Create task
        created_task = create_task(test_db, sample_task_create, sample_user.id)
        task_id = created_task.id
        
        # Delete task
        deleted_task = task.remove(test_db, id=task_id)
        
        # Assertions
        assert deleted_task.id == task_id
        
        # Verify deletion
        retrieved_task = task.get(test_db, id=task_id)
        assert retrieved_task is None

    def test_get_multi_tasks(self, test_db, sample_task_type, sample_user):
        """Test retrieving multiple tasks."""
        # Create multiple tasks
        task_data_list = [
            TaskCreate(title="Task A", type_id=sample_task_type.id, status="pending", assigned_to=sample_user.id),
            TaskCreate(title="Task B", type_id=sample_task_type.id, status="pending", assigned_to=sample_user.id),
            TaskCreate(title="Task C", type_id=sample_task_type.id, status="completed", assigned_to=sample_user.id),
        ]
        
        created_tasks = []
        for task_data in task_data_list:
            created_task = create_task(test_db, task_data, sample_user.id)
            created_tasks.append(created_task)
        
        # Retrieve multiple tasks
        retrieved_tasks = task.get_multi(test_db, skip=0, limit=10)
        
        # Assertions
        assert len(retrieved_tasks) == 3
        retrieved_titles = [t.title for t in retrieved_tasks]
        for created_task in created_tasks:
            assert created_task.title in retrieved_titles

    def test_get_with_filters(self, test_db, sample_task_type, sample_user, sample_assignee):
        """Test retrieving tasks with filters."""
        # Create tasks with different assignees
        task1_data = TaskCreate(
            title="User Task",
            type_id=sample_task_type.id,
            status="pending",
            assigned_to=sample_user.id
        )
        task2_data = TaskCreate(
            title="Assignee Task",
            type_id=sample_task_type.id,
            status="pending",
            assigned_to=sample_assignee.id
        )
        
        create_task(test_db, task1_data, sample_user.id)
        create_task(test_db, task2_data, sample_user.id)
        
        # Get tasks with filter
        filtered_tasks = task.get_with_filters(test_db, assigned_to=sample_user.id)
        
        # Assertions
        assert len(filtered_tasks) == 1
        assert filtered_tasks[0].title == "User Task"
        assert filtered_tasks[0].assigned_to == sample_user.id


class TestTaskValidation:
    """Test cases for Task validation and edge cases."""

    def test_create_task_with_minimal_data(self, test_db, sample_task_type, sample_user):
        """Test creating a task with minimal required data."""
        minimal_data = TaskCreate(
            title="Minimal Task",
            type_id=sample_task_type.id,
            status="pending"
        )
        
        created_task = create_task(test_db, minimal_data, sample_user.id)
        
        assert created_task.title == "Minimal Task"
        assert created_task.description is None
        assert created_task.assigned_to is None
        assert created_task.assigned_by == sample_user.id

    def test_create_task_without_assignee(self, test_db, sample_task_type, sample_user):
        """Test creating a task without assignee."""
        task_data = TaskCreate(
            title="No Assignee Task",
            description="Task with no assignee",
            type_id=sample_task_type.id,
            status="pending"
        )
        
        created_task = create_task(test_db, task_data, sample_user.id)
        
        assert created_task.assigned_to is None
        assert created_task.assigned_by == sample_user.id

    def test_partial_update_task(self, test_db, sample_task_create, sample_user):
        """Test partial update of a task."""
        # Create task
        created_task = create_task(test_db, sample_task_create, sample_user.id)
        
        # Partial update - only status
        update_data = TaskUpdate(status="completed")
        
        # Update task
        updated_task = task.update(test_db, db_obj=created_task, obj_in=update_data)
        
        # Assertions
        assert updated_task.status == "completed"
        assert updated_task.title == created_task.title  # Should remain unchanged
        assert updated_task.description == created_task.description  # Should remain unchanged

    def test_update_task_with_none_values(self, test_db, sample_task_create, sample_user):
        """Test updating a task with None values."""
        # Create task
        created_task = create_task(test_db, sample_task_create, sample_user.id)
        
        # Update with None values (should not change existing values)
        update_data = TaskUpdate(
            title=None,
            description=None,
            status=None,
            assigned_to=None
        )
        
        updated_task = task.update(test_db, db_obj=created_task, obj_in=update_data)
        
        # Values should remain unchanged
        assert updated_task.title == created_task.title
        assert updated_task.description == created_task.description
        assert updated_task.status == created_task.status
        assert updated_task.assigned_to == created_task.assigned_to

    def test_create_task_self_assignment(self, test_db, sample_task_type, sample_user):
        """Test creating a task where user assigns to themselves."""
        task_data = TaskCreate(
            title="Self Assigned Task",
            type_id=sample_task_type.id,
            status="pending",
            assigned_to=sample_user.id
        )
        
        created_task = create_task(test_db, task_data, sample_user.id)
        
        assert created_task.assigned_by == sample_user.id
        assert created_task.assigned_to == sample_user.id

    def test_get_all_tasks(self, test_db, sample_task_type, sample_user):
        """Test retrieving all tasks."""
        # Create multiple tasks
        for i in range(5):
            task_data = TaskCreate(
                title=f"Task {i}",
                type_id=sample_task_type.id,
                status="pending",
                assigned_to=sample_user.id
            )
            create_task(test_db, task_data, sample_user.id)
        
        # Get all tasks
        all_tasks = task.get_all(test_db)
        
        # Assertions
        assert len(all_tasks) == 5