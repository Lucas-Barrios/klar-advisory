import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

_client: Client | None = None


def get_supabase() -> Client:
    global _client
    if _client is None:
        url = os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_SERVICE_KEY")
        if not url:
            raise RuntimeError("Missing required environment variable: SUPABASE_URL")
        if not key:
            raise RuntimeError("Missing required environment variable: SUPABASE_SERVICE_KEY")
        _client = create_client(url, key)
    return _client
