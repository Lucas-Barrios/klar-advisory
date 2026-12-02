"""Log lines from module loggers must carry the request id and format cleanly.

Runs the real startup in a subprocess: under pytest, logging.basicConfig is a
no-op because pytest already installed root handlers.
"""

import os
import subprocess
import sys
from pathlib import Path

SCRIPT = """
import logging, main
from services.request_id import set_request_id
set_request_id("rid-123")
logging.getLogger("services.anything").warning("hello")
"""


def test_module_logger_lines_format_with_request_id():
    env = {**os.environ, "LANGSMITH_TRACING": "false", "LANGCHAIN_TRACING_V2": "false"}
    result = subprocess.run(
        [sys.executable, "-c", SCRIPT],
        cwd=Path(__file__).resolve().parents[1],
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert "[rid-123] services.anything — hello" in result.stderr
    assert "Logging error" not in result.stderr
