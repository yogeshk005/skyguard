import sqlite3
from datetime import datetime, timezone
from .config import DATABASE_URL, DB_PATH

if not DATABASE_URL:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)


class PostgresConnection:
    """Small psycopg adapter preserving the app's existing execute API."""
    def __init__(self, connection):
        self.connection = connection

    def execute(self, query, params=()):
        return self.connection.execute(query.replace("?", "%s"), params)

    def executemany(self, query, params):
        return self.connection.executemany(query.replace("?", "%s"), params)

    def __enter__(self):
        self.connection.__enter__()
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return self.connection.__exit__(exc_type, exc_value, traceback)

def connect():
    if DATABASE_URL:
        try:
            import psycopg
            from psycopg.rows import dict_row
        except ImportError as exc:
            raise RuntimeError("PostgreSQL is configured but psycopg is missing. Install backend requirements.") from exc
        return PostgresConnection(psycopg.connect(DATABASE_URL, row_factory=dict_row))
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    return c

def init_db():
    with connect() as c:
        schema = """
        CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,user_id TEXT,name TEXT NOT NULL,description TEXT DEFAULT '',project_type TEXT DEFAULT 'application',primary_language TEXT DEFAULT '',root_label TEXT,token_hash TEXT,created_at TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);
        CREATE TABLE IF NOT EXISTS scans(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,started_at TEXT NOT NULL,ended_at TEXT NOT NULL,files_scanned INTEGER NOT NULL DEFAULT 0,findings_count INTEGER NOT NULL DEFAULT 0,scan_type TEXT NOT NULL DEFAULT 'full',status TEXT NOT NULL DEFAULT 'completed',FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE);
        CREATE TABLE IF NOT EXISTS findings(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,fingerprint TEXT NOT NULL,title TEXT NOT NULL,severity TEXT NOT NULL,category TEXT NOT NULL,message TEXT NOT NULL,file_path TEXT,line INTEGER,column_no INTEGER,analyzer TEXT,code_snippet TEXT,status TEXT NOT NULL DEFAULT 'open',explanation TEXT,user_message TEXT,suggested_fix TEXT,created_at TEXT NOT NULL,FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,UNIQUE(project_id,fingerprint));
        CREATE TABLE IF NOT EXISTS runtime_logs(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,level TEXT NOT NULL,message TEXT NOT NULL,stack_trace TEXT,file_path TEXT,line INTEGER,occurred_at TEXT NOT NULL,FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE);
        CREATE TABLE IF NOT EXISTS project_context_files(project_id TEXT NOT NULL,file_path TEXT NOT NULL,content TEXT NOT NULL,sha256 TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(project_id,file_path),FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE);
        CREATE TABLE IF NOT EXISTS project_context_state(project_id TEXT PRIMARY KEY,complete INTEGER NOT NULL DEFAULT 0,manifest_files INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL,FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE);
        CREATE INDEX IF NOT EXISTS idx_findings_project ON findings(project_id);
        CREATE INDEX IF NOT EXISTS idx_findings_fingerprint ON findings(fingerprint);
        CREATE INDEX IF NOT EXISTS idx_scans_project ON scans(project_id,started_at);
        """
        if DATABASE_URL:
            for statement in schema.split(";"):
                if statement.strip():
                    c.execute(statement)
            cols = {row["column_name"] for row in c.execute(
                "SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='projects'"
            )}
        else:
            c.executescript(schema)
            cols={r[1] for r in c.execute("PRAGMA table_info(projects)")}
        for name, definition in [("user_id","TEXT"),("description","TEXT DEFAULT ''"),("project_type","TEXT DEFAULT 'application'"),("primary_language","TEXT DEFAULT ''"),("token_hash","TEXT")]:
            if name not in cols:
                if DATABASE_URL:
                    c.execute(f"ALTER TABLE projects ADD COLUMN IF NOT EXISTS {name} {definition}")
                else:
                    c.execute(f"ALTER TABLE projects ADD COLUMN {name} {definition}")
        if DATABASE_URL:
            c.execute("""DELETE FROM findings WHERE ctid IN (
                SELECT duplicate_ctid FROM (
                    SELECT ctid AS duplicate_ctid,
                           row_number() OVER (PARTITION BY project_id,fingerprint ORDER BY ctid) AS row_number
                    FROM findings
                ) ranked WHERE row_number > 1
            )""")
        else:
            c.execute("DELETE FROM findings WHERE rowid NOT IN (SELECT MIN(rowid) FROM findings GROUP BY project_id,fingerprint)")
        c.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_findings_project_fingerprint ON findings(project_id,fingerprint)")

def now(): return datetime.now(timezone.utc).isoformat()
