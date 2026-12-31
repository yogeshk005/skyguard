"""Opt-in Python runtime error forwarding to a SkyGuard project."""
import logging
from queue import Full, Queue
import re
import threading
import traceback
import asyncio
from pathlib import Path
from urllib.parse import quote

import requests


def _send_event(api_url, project_id, token, timeout, payload):
    requests.post(
        f"{api_url.rstrip('/')}/api/projects/{quote(project_id, safe='')}/runtime-logs",
        json=payload,
        headers={"Authorization": f"Bearer {token}"},
        timeout=timeout,
    ).raise_for_status()


class SkyGuardLogHandler(logging.Handler):
    """Queue ERROR+ records so network delivery never blocks application threads."""

    def __init__(self, api_url: str, project_id: str, token: str, timeout: float = 4.0, project_root: str | None = None):
        super().__init__(level=logging.ERROR)
        self.api_url = api_url.rstrip("/")
        self.project_id = project_id
        self.token = token
        self.timeout = timeout
        self.project_root = Path(project_root).resolve() if project_root else None
        self._events = Queue(maxsize=256)
        self.delivery_failures = 0
        self.dropped_events = 0
        self._worker = threading.Thread(target=self._deliver, name="skyguard-log-forwarder", daemon=True)
        self._worker.start()

    def _deliver(self):
        while True:
            payload = self._events.get()
            try:
                _send_event(self.api_url, self.project_id, self.token, self.timeout, payload)
            except Exception:
                # Do not log through the application's handlers from this worker.
                self.delivery_failures += 1
            finally:
                self._events.task_done()

    def emit(self, record: logging.LogRecord) -> None:
        try:
            message = self.format(record)
            stack = "".join(traceback.format_exception(*record.exc_info)) if record.exc_info else ""
            if self.project_root:
                stack = stack.replace(str(self.project_root), ".").replace(str(self.project_root).replace("\\", "/"), ".")
            secret_pattern = r"(?i)(api[_-]?key|secret|password|token|authorization)(\s*[=:]\s*)(['\"]?)[^\s,'\";]+"
            message = re.sub(secret_pattern, r"\1\2\3[REDACTED]", message)
            stack = re.sub(secret_pattern, r"\1\2\3[REDACTED]", stack)
            file_path, line = record.pathname, record.lineno
            match = re.search(r'File "([^"]+)", line (\d+)', stack)
            if match:
                file_path, line = match.group(1), int(match.group(2))
            try:
                file_path = Path(file_path).resolve().relative_to(self.project_root).as_posix() if self.project_root else Path(file_path).name
            except (OSError, ValueError):
                file_path = Path(file_path).name
            payload = {"level": record.levelname, "message": message[:6000], "stack_trace": stack[:12000],
                       "file_path": file_path[:1000], "line": line}
            try:
                self._events.put_nowait(payload)
            except Full:
                self.dropped_events += 1
        except Exception:
            # A reporting failure must never affect the monitored application.
            self.delivery_failures += 1


def configure_runtime_monitoring(api_url: str, project_id: str, token: str,
                                 logger_names=("", "uvicorn.error"), level=logging.ERROR, project_root: str | None = None):
    """Attach a handler to root and selected loggers; safe to call more than once."""
    targets = [logging.getLogger(name) for name in logger_names]
    handler = next((h for target in targets for h in target.handlers
                    if isinstance(h, SkyGuardLogHandler) and h.project_id == project_id), None)
    if handler is None:
        handler = SkyGuardLogHandler(api_url, project_id, token, project_root=project_root)
        handler.setLevel(level)
        handler.setFormatter(logging.Formatter("%(levelname)s %(name)s: %(message)s"))
    for target in targets:
        if handler not in target.handlers:
            target.addHandler(handler)
    return handler


def configure_fastapi_monitoring(app, api_url: str, project_id: str, token: str, timeout: float = 4.0):
    """Report HTTP 4xx/5xx responses (including route-not-found 404s) to SkyGuard.

    Call once after creating the FastAPI app. HTTP response events are forwarded
    off the event loop so a local SkyGuard outage does not delay API responses.
    """
    endpoint=api_url.rstrip("/")

    @app.middleware("http")
    async def skyguard_http_errors(request, call_next):
        try:
            response=await call_next(request)
        except Exception as exc:
            payload={"level":"ERROR","message":f"HTTP error response: 500 {request.method} {request.url.path} ({type(exc).__name__})",
                     "stack_trace":"","file_path":None,"line":None}
            try: await asyncio.to_thread(_send_event,endpoint,project_id,token,timeout,payload)
            except Exception: logging.getLogger("skyguard.runtime").warning("Could not forward HTTP 500 to SkyGuard")
            raise
        if response.status_code >= 400:
            level="ERROR" if response.status_code >= 500 else "WARNING"
            payload={"level":level,"message":f"HTTP error response: {response.status_code} {request.method} {request.url.path}",
                     "stack_trace":"","file_path":None,"line":None}
            try: await asyncio.to_thread(_send_event,endpoint,project_id,token,timeout,payload)
            except Exception: logging.getLogger("skyguard.runtime").warning("Could not forward HTTP error response to SkyGuard")
        return response

    return app
