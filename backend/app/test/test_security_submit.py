
import pytest
from httpx import AsyncClient, ASGITransport
from app.src.config import get_settings
from app.src.auth import get_current_user, TokenPayload
from main import app
from unittest.mock import AsyncMock, MagicMock, patch

# Mock dependencies
@pytest.fixture
def mock_settings():
    settings = get_settings()
    settings.supabase_jwt_secret = "test-secret"
    return settings

@pytest.fixture
def mock_redis():
    mock = AsyncMock()
    # Default: set(nx=True) returns True (key was set, not limited)
    mock.set.return_value = True
    mock.ttl.return_value = 60
    return mock

@pytest.fixture
def mock_supabase():
    mock = MagicMock()
    # Mock storage upload
    mock.storage.from_().upload.return_value = {"Key": "test/path"}
    # Mock DB insert
    mock.table().insert().execute.return_value = MagicMock()
    return mock

@pytest.fixture
def override_deps(mock_redis, mock_supabase):
    # Override Redis dependency
    with patch("app.src.dependencies.get_redis", return_value=mock_redis), \
         patch("app.src.routes.submit.get_supabase", return_value=mock_supabase), \
         patch("app.src.routes.submit.upload_submission", new_callable=AsyncMock) as mock_upload, \
         patch("app.src.tasks.judge.judge_submission.delay") as mock_celery:
        
        yield {"redis": mock_redis, "supabase": mock_supabase, "upload": mock_upload, "celery": mock_celery}

@pytest.mark.asyncio
async def test_submit_valid_zip(override_deps):
    """Test standard valid submission."""
    
    # Mock auth
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id="t1")
    app.dependency_overrides[get_current_user] = lambda: mock_user

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        files = {"file": ("submission.zip", b"PK\x03\x04valid-zip-content", "application/zip")}
        response = await ac.post("/submit", files=files)
    
    assert response.status_code == 202
    data = response.json()
    assert "id" in data
    assert data["status"] == "queued"
    
    # Verify set was called with nx=True
    override_deps["redis"].set.assert_called_with("rate:submit:t1", 1, ex=60, nx=True)
    # Verify Celery task dispatched
    override_deps["celery"].assert_called_once()

@pytest.mark.asyncio
async def test_submit_invalid_file_type(override_deps):
    """Test rejecting non-zip file extensions."""
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id="t1")
    app.dependency_overrides[get_current_user] = lambda: mock_user

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        files = {"file": ("submission.txt", b"text content", "text/plain")}
        response = await ac.post("/submit", files=files)
    
    assert response.status_code == 415
    assert "Only .zip files" in response.json()["detail"]

@pytest.mark.asyncio
async def test_submit_invalid_magic_bytes(override_deps):
    """Test rejecting file with .zip extension but bad magic bytes."""
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id="t1")
    app.dependency_overrides[get_current_user] = lambda: mock_user

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        files = {"file": ("fake.zip", b"bad-magic-bytes", "application/zip")}
        response = await ac.post("/submit", files=files)
    
    assert response.status_code == 415
    assert "bad magic bytes" in response.json()["detail"]

@pytest.mark.asyncio
async def test_submit_rate_limited(override_deps):
    """Test 429 when cached rate limit key exists."""
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id="t1")
    app.dependency_overrides[get_current_user] = lambda: mock_user
    
    # Simulate rate limit hit: set returns False (key existed)
    override_deps["redis"].set.return_value = False

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        files = {"file": ("submission.zip", b"PK\x03\x04valid", "application/zip")}
        response = await ac.post("/submit", files=files)
    
    assert response.status_code == 429
    assert "Rate limited" in response.json()["detail"]

@pytest.mark.asyncio
async def test_submit_no_team(override_deps):
    """Test blocking users without a team."""
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id=None)
    app.dependency_overrides[get_current_user] = lambda: mock_user

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        files = {"file": ("submission.zip", b"PK\x03\x04valid", "application/zip")}
        response = await ac.post("/submit", files=files)
    
    assert response.status_code == 403
    assert "must join a team" in response.json()["detail"]
