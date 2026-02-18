
import pytest
from httpx import AsyncClient, ASGITransport
from app.src.auth import get_current_user, TokenPayload
from main import app
from unittest.mock import AsyncMock, patch, MagicMock

@pytest.fixture
def mock_redis():
    mock = AsyncMock() # redis client is async for most calls
    # BUT pubsub() method is sync, returns a client
    mock.pubsub = MagicMock()
    
    pubsub_client = AsyncMock()
    mock.pubsub.return_value = pubsub_client
    
    # get_message() is awaited, returns a dict or None
    # We mock it to return a progress event, then None (sleep), then complete
    side_effects = [
        {"type": "message", "data": b'{"step": "init", "status": "pending", "progress": 0}'},
        None,
        {"type": "message", "data": b'{"step": "done", "status": "done", "progress": 100}'},
    ]
    pubsub_client.get_message.side_effect = side_effects
    
    # Mock sleep to be instant
    patch("asyncio.sleep", new_callable=AsyncMock).start()

    return mock

@pytest.fixture
def override_deps(mock_redis):
    with patch("app.src.dependencies.get_redis", return_value=mock_redis):
        yield {"redis": mock_redis}

@pytest.mark.asyncio
async def test_stream_valid_access(override_deps):
    """Test user can stream their team's submission."""
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id="t1")
    app.dependency_overrides[get_current_user] = lambda: mock_user
    
    # Mock Redis metadata says owner is t1
    override_deps["redis"].hgetall.return_value = {"team_id": "t1", "status": "processing"}

    # We don't actually need to consume the stream fully, just check status code
    # The stream endpoint returns StreamingResponse immediately after checks.
    
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/stream/sub-123")
    
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")

@pytest.mark.asyncio
async def test_stream_forbidden_access(override_deps):
    """Test user cannot stream another team's submission."""
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id="t1")
    app.dependency_overrides[get_current_user] = lambda: mock_user
    
    # Mock Redis metadata says owner is t2
    override_deps["redis"].hgetall.return_value = {"team_id": "t2", "status": "processing"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/stream/sub-456")
    
    # Should get 403 Forbidden
    assert response.status_code == 403

@pytest.mark.asyncio
async def test_stream_not_found(override_deps):
    """Test valid team, but submission does not exist."""
    mock_user = TokenPayload(user_id="u1", email="test@test.com", team_id="t1")
    app.dependency_overrides[get_current_user] = lambda: mock_user
    
    # Mock Redis metadata returns empty dict (not found)
    override_deps["redis"].hgetall.return_value = {}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/stream/sub-999")
    
    # Should get 404 Not Found
    assert response.status_code == 404
