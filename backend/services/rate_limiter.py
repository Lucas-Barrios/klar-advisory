import logging
import os

from slowapi import Limiter
from slowapi.util import get_remote_address

logger = logging.getLogger(__name__)

_redis_url = os.getenv("REDIS_URL") or os.getenv("RATE_LIMIT_REDIS_URL")

if _redis_url:
    limiter = Limiter(key_func=get_remote_address, storage_uri=_redis_url)
else:
    logger.warning(
        "REDIS_URL is not set — rate limiter is using in-memory storage. "
        "Limits will reset on every deploy or cold start and are not shared across instances."
    )
    limiter = Limiter(key_func=get_remote_address)
