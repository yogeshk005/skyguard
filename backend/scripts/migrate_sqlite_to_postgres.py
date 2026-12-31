"""Copy an existing SkyGuard SQLite database into DATABASE_URL PostgreSQL.

The migration is additive: it never deletes or changes the SQLite source file.
Rows already present in PostgreSQL are left untouched, so rerunning is safe.
"""
import argparse
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

import psycopg

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import DATABASE_URL, DB_PATH
from app.db import init_db


TABLES = {
    "users": ("id", "email", "password_hash", "created_at"),
    "projects": ("id", "user_id", "name", "description", "project_type", "primary_language", "root_label", "token_hash", "created_at"),
    "scans": ("id", "project_id", "started_at", "ended_at", "files_scanned", "findings_count", "scan_type", "status"),
    "findings": ("id", "project_id", "fingerprint", "title", "severity", "category", "message", "file_path", "line", "column_no", "analyzer", "code_snippet", "status", "explanation", "user_message", "suggested_fix", "created_at"),
    "runtime_logs": ("id", "project_id", "level", "message", "stack_trace", "file_path", "line", "occurred_at"),
    "project_context_files": ("project_id", "file_path", "content", "sha256", "updated_at"),
    "project_context_state": ("project_id", "complete", "manifest_files", "updated_at"),
}


def main():
    parser = argparse.ArgumentParser(description="Copy SkyGuard SQLite data to the PostgreSQL DATABASE_URL.")
    parser.add_argument("--sqlite-path", type=Path, default=DB_PATH, help="Source SQLite file (default: backend/data/skyguard.db)")
    args = parser.parse_args()
    source = args.sqlite_path.expanduser().resolve()
    if not DATABASE_URL.startswith(("postgres://", "postgresql://")):
        raise SystemExit("Set DATABASE_URL to a PostgreSQL connection URL before running this migration.")
    if not source.is_file():
        raise SystemExit(f"SQLite source file does not exist: {source}")

    init_db()
    totals = {}
    with closing(sqlite3.connect(source)) as sqlite_db, psycopg.connect(DATABASE_URL) as postgres_db:
        sqlite_db.row_factory = sqlite3.Row
        for table, columns in TABLES.items():
            column_sql = ",".join(columns)
            placeholders = ",".join("%s" for _ in columns)
            insert = f"INSERT INTO {table} ({column_sql}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
            source_cursor = sqlite_db.execute(f"SELECT {column_sql} FROM {table}")
            copied = 0
            while batch := source_cursor.fetchmany(500):
                values = [tuple(row[column] for column in columns) for row in batch]
                cursor = postgres_db.cursor()
                cursor.executemany(insert, values)
                copied += cursor.rowcount
            totals[table] = copied

    for table, count in totals.items():
        print(f"{table}: copied {count} row(s)")
    print("Migration complete. The SQLite source was kept unchanged.")


if __name__ == "__main__":
    main()
