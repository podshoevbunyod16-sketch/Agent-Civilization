#!/usr/bin/env python3
"""Поднимает локальный PostgreSQL для разработки (без Docker).

Сначала используется пакет `pgserver` (встроенные бинарники PostgreSQL 16).
Если его нет (например, Termux/Android, где pgserver не собирается), скрипт
автоматически запускает системный PostgreSQL через `initdb`/`pg_ctl`.
Скрипт рассчитан на длительную работу: он держит сервер запущенным,
пока процесс не будет остановлен (Ctrl+C / SIGTERM).

    python scripts/dev_db.py [--db agent_civilization]

Переменные окружения для backend:
    DATABASE_URL=postgresql+asyncpg://postgres@/<db>?host=<PGDATA>
"""

from __future__ import annotations

import argparse
import shutil
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "var" / "pgdata"
SOCKET_DIR = ROOT / "var" / "pgsocket"
LOG_FILE = ROOT / "var" / "postgres.log"


def _binary(name: str) -> str | None:
    return shutil.which(name)


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def _database_exists(psql_output: str) -> bool:
    return "present" in psql_output


class NativePostgres:
    """Небольшая обёртка над системным PostgreSQL (fallback без pgserver)."""

    def __init__(self, data_dir: Path, socket_dir: Path, log_file: Path) -> None:
        self.data_dir = data_dir
        self.socket_dir = socket_dir
        self.log_file = log_file
        self.port = 0
        self.pg_ctl = _binary("pg_ctl")
        self.pg_isready = _binary("pg_isready")
        self.psql_bin = _binary("psql")

    def _require(self, name: str, path: str | None) -> str:
        if not path:
            raise RuntimeError(
                f"Не найдена команда '{name}'. Установите PostgreSQL "
                "(например: pkg install postgresql) или пакет pgserver."
            )
        return path

    def start(self) -> None:
        initdb = self._require("initdb", _binary("initdb"))
        pg_ctl = self._require("pg_ctl", self.pg_ctl)
        self._require("pg_isready", self.pg_isready)
        self._require("psql", self.psql_bin)

        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.socket_dir.mkdir(parents=True, exist_ok=True)
        self.log_file.parent.mkdir(parents=True, exist_ok=True)

        if not (self.data_dir / "PG_VERSION").exists():
            result = subprocess.run(
                [
                    initdb,
                    "-D",
                    str(self.data_dir),
                    "-U",
                    "postgres",
                    "--auth=trust",
                    "--encoding=UTF8",
                    "--no-locale",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            if result.returncode != 0:
                raise RuntimeError(f"initdb завершился с ошибкой:\n{result.stderr}")

        self.port = _free_port()
        result = subprocess.run(
            [
                pg_ctl,
                "-D",
                str(self.data_dir),
                "-l",
                str(self.log_file),
                "-o",
                f"-k {self.socket_dir} -p {self.port}",
                "-w",
                "start",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode != 0:
            raise RuntimeError(
                "Не удалось запустить PostgreSQL:\n"
                f"{result.stderr}\n{result.stdout}\nЛог: {self.log_file}"
            )

    def psql(self, sql: str) -> str:
        result = subprocess.run(
            [
                self._require("psql", self.psql_bin),
                "-h",
                str(self.socket_dir),
                "-p",
                str(self.port),
                "-U",
                "postgres",
                "-d",
                "postgres",
                "-tA",
                "-c",
                sql,
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        return result.stdout

    def database_url(self, database: str) -> str:
        return (
            "postgresql+asyncpg://postgres@/"
            f"{database}?host={self.socket_dir}&port={self.port}"
        )

    def cleanup(self) -> None:
        if not self.pg_ctl:
            return
        subprocess.run(
            [self.pg_ctl, "-D", str(self.data_dir), "-m", "fast", "stop"],
            capture_output=True,
            text=True,
            check=False,
        )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--db", default="agent_civilization")
    args = parser.parse_args()

    try:
        import pgserver
    except ImportError:
        pgserver = None

    try:
        if pgserver is not None:
            # cleanup_mode=None: сервер остаётся жить после выхода из скрипта
            server = pgserver.get_server(str(DATA_DIR), cleanup_mode=None)
            database = args.db.replace("'", "''")
            exists = server.psql(
                f"SELECT 'present' FROM pg_database WHERE datname = '{database}';"
            )
            if not _database_exists(exists):
                server.psql(f'CREATE DATABASE "{args.db}";')
                print(f"Создана база {args.db}", flush=True)
            database_url = (
                "postgresql+asyncpg://postgres@/"
                f"{args.db}?host={server.get_uri().split('host=')[-1]}"
            )
        else:
            print(
                "pgserver не установлен; использую системный PostgreSQL "
                "(fallback для Termux/Android)",
                flush=True,
            )
            native = NativePostgres(DATA_DIR, SOCKET_DIR, LOG_FILE)
            native.start()
            database = args.db.replace("'", "''")
            exists = native.psql(
                f"SELECT 'present' FROM pg_database WHERE datname = '{database}';"
            )
            if not _database_exists(exists):
                native.psql(f'CREATE DATABASE "{args.db}";')
                print(f"Создана база {args.db}", flush=True)
            server = native
            database_url = native.database_url(args.db)
    except (RuntimeError, subprocess.CalledProcessError) as exc:
        print(f"Ошибка PostgreSQL: {exc}", file=sys.stderr)
        return 1

    print("PostgreSQL готов", flush=True)
    print(f"DATABASE_URL={database_url}", flush=True)

    stopping = False

    def _stop(*_: object) -> None:
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    while not stopping:
        time.sleep(1)
    print("Остановка PostgreSQL", flush=True)
    server.cleanup()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
