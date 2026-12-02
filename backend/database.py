from settings import get_settings
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

_client: Client | None = None


def get_supabase() -> Client:
    global _client
    if _client is None:
        url = get_settings().supabase_url
        key = get_settings().supabase_service_key
        if not url:
            raise RuntimeError("Missing required environment variable: SUPABASE_URL")
        if not key:
            raise RuntimeError("Missing required environment variable: SUPABASE_SERVICE_KEY")
        _client = create_client(url, key)
    return _client
