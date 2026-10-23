"""Feature checks for P2 (React todo).

The feature set is identical to P1's todo checks, so this module re-exports them
rather than duplicating them (one source of truth for the todo feature list).
Running mode differs only in how the artifact is served -- that is handled by
runner/featcheck.py, not here.
"""

from p1 import CHECKS  # noqa: F401
