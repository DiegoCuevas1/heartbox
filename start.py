"""Run the local HeartBox app from a prepared checkout with 'python start.py'."""
from pathlib import Path
import os
import shutil
import socket
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parent
API = ROOT / 'backend' / 'heartbox'
WEB = ROOT / 'frontend'
PYTHON = API / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
NEXT = WEB / 'node_modules' / 'next' / 'dist' / 'bin' / 'next'


def main():
    node = shutil.which("node")
    if not node or not PYTHON.exists() or not NEXT.exists():
        sys.exit("Install the API and web dependencies first. See Local setup in README.md.")
    for port in (8000, 3000):
        with socket.socket() as sock:
            if sock.connect_ex(("127.0.0.1", port)) == 0:
                sys.exit(f"Port {port} is already in use. Check for an existing HeartBox server.")
    api = [str(PYTHON), "manage.py"]
    subprocess.run([*api, "migrate", "--noinput"], cwd=API, check=True)
    processes = []
    try:
        processes.append(subprocess.Popen([*api, "runserver", "127.0.0.1:8000", "--noreload"], cwd=API))
        processes.append(subprocess.Popen([node, NEXT, "dev", "-H", "127.0.0.1", "-p", "3000"], cwd=WEB))
        while all(process.poll() is None for process in processes):
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
            process.wait()


if __name__ == "__main__":
    main()
