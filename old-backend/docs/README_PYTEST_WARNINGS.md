# Pytest Collection Warnings

## Warning Context
When running the test suite, you may see warnings like:
```
PytestCollectionWarning: cannot collect test class 'TestCreateRequest' because it has a __init__ constructor
```

## Explanation
These warnings occur because pytest tries to collect any class that starts with "Test" as a test class. However, our SQLModel classes (like `TestCreateRequest`, `TestType`, etc.) have `__init__` constructors which pytest cannot handle as test classes.

## These warnings are harmless and don't affect test execution.

## Solutions (Optional)

### Option 1: Suppress in pytest.ini
Add to `pytest.ini`:
```ini
[tool:pytest]
filterwarnings =
    ignore::pytest.PytestCollectionWarning
```

### Option 2: Rename Model Classes
If desired, model classes could be renamed to not start with "Test":
- `TestCreateRequest` → `CreateTestRequest`
- `TestType` → `TestTypeEnum`
- etc.

### Option 3: Configure Collection Pattern
Add to `pytest.ini`:
```ini
[tool:pytest]
python_classes = Test*[!Request][!Type][!Base][!Model]*
```

## Recommendation
**No action needed** - these warnings don't impact functionality and are a common occurrence when mixing pytest with domain models that follow "Test*" naming conventions.