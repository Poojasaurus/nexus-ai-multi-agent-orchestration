"""Optional Redis + Celery task dispatch abstraction (runs cleanly in-process when USE_CELERY=false)."""

from __future__ import annotations

import threading
from typing import Optional

from config.settings import settings
from orchestration.workflow import NexusGraphState, execute_nexus_workflow


def dispatch_workflow_task(task_id: str, resume_state: Optional[NexusGraphState] = None) -> str:
    """Dispatch workflow to Celery+Redis if enabled and available, otherwise run in local background thread."""
    if settings.use_celery:
        try:
            from celery import Celery

            celery_app = Celery("nexus_worker", broker=settings.redis_url, backend=settings.redis_url)
            celery_app.send_task("nexus.run_workflow", args=[task_id, resume_state])
            return "celery"
        except Exception:
            pass

    thread = threading.Thread(
        target=execute_nexus_workflow,
        args=(task_id, resume_state),
        daemon=True,
    )
    thread.start()
    return "local_thread"
