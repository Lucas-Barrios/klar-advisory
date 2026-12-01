"""Minimal in-memory stand-in for the supabase-py query builder.

Supports the subset the pipeline routers use: select (columns ignored except
for plain field lists), insert, update, eq, in_, order, limit, single, execute.
Embedded selects ("*, students(...)") are not supported on purpose: the
pipeline code avoids them so it stays testable.
"""

from __future__ import annotations

import copy
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace


class _Query:
    def __init__(self, db: "FakeDB", table: str):
        self.db = db
        self.table = table
        self.action = "select"
        self.payload = None
        self.filters: list = []
        self.order_by = None
        self.limit_n = None
        self.single_row = False

    def select(self, *_args, **_kwargs):
        self.action = "select"
        return self

    def insert(self, payload):
        self.action = "insert"
        self.payload = payload
        return self

    def update(self, payload):
        self.action = "update"
        self.payload = payload
        return self

    def eq(self, column, value):
        self.filters.append(lambda r, c=column, v=value: r.get(c) == v)
        return self

    def in_(self, column, values):
        values = list(values)
        self.filters.append(lambda r, c=column, v=values: r.get(c) in v)
        return self

    def order(self, column, desc=False):
        self.order_by = (column, desc)
        return self

    def limit(self, n):
        self.limit_n = n
        return self

    def single(self):
        self.single_row = True
        return self

    def _matches(self, row):
        return all(f(row) for f in self.filters)

    def execute(self):
        rows = self.db.tables.setdefault(self.table, [])
        if self.action == "insert":
            items = self.payload if isinstance(self.payload, list) else [self.payload]
            created = []
            for item in items:
                row = {"id": str(uuid.uuid4()), "created_at": self.db.next_ts(), **copy.deepcopy(item)}
                for key, value in self.db.defaults.get(self.table, {}).items():
                    row.setdefault(key, copy.deepcopy(value))
                rows.append(row)
                created.append(copy.deepcopy(row))
            return SimpleNamespace(data=created, count=len(created))
        if self.action == "update":
            changed = []
            for row in rows:
                if self._matches(row):
                    row.update(copy.deepcopy(self.payload))
                    changed.append(copy.deepcopy(row))
            return SimpleNamespace(data=changed, count=len(changed))
        result = [copy.deepcopy(r) for r in rows if self._matches(r)]
        if self.order_by:
            col, desc = self.order_by
            result.sort(key=lambda r: (r.get(col) is None, r.get(col) or ""), reverse=desc)
        if self.limit_n is not None:
            result = result[: self.limit_n]
        if self.single_row:
            return SimpleNamespace(data=result[0] if result else None, count=len(result))
        return SimpleNamespace(data=result, count=len(result))


class FakeDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {}
        self._tick = 0
        self.defaults = {
            "employers": {
                "status": "prospect",
                "fee_schedule": {"contract_signed": 100000, "started": 250000, "probation_passed": 100000},
            },
            "introductions": {"status": "proposed", "match_reasons": []},
            "training_positions": {"status": "open", "seats": 1, "min_german_level": "B1"},
            "fee_events": {"status": "due"},
        }

    def next_ts(self) -> str:
        self._tick += 1
        return datetime(2026, 12, 1, tzinfo=timezone.utc).replace(second=self._tick % 60, minute=self._tick // 60).isoformat()

    def table(self, name: str) -> _Query:
        return _Query(self, name)

    def rows(self, name: str) -> list[dict]:
        return self.tables.get(name, [])
