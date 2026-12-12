"""Run the local HeartBox app from a prepared checkout with 'python start.py'.

Pass --prod to build the web app and serve it in production mode, so testers see
real navigation performance instead of the dev server's on-demand compilation.

    python start.py            # Django dev server + Next.js dev server
    python start.py --prod     # Django dev server + Next.js production build
"""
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
    prod = '--prod' in sys.argv[1:]
    node = shutil.which("node")
    if not node or not PYTHON.exists() or not NEXT.exists():
        sys.exit("Install the API and web dependencies first. See Local setup in README.md.")
    for port in (8000, 3000):
        with socket.socket() as sock:
            if sock.connect_ex(("127.0.0.1", port)) == 0:
                sys.exit(f"Port {port} is already in use. Check for an existing HeartBox server.")
    api = [str(PYTHON), "manage.py"]
    subprocess.run([*api, "migrate", "--noinput"], cwd=API, check=True)
    web_command = [node, NEXT, "dev", "-H", "127.0.0.1", "-p", "3000"]
    web_env = os.environ.copy()
    if prod:
        print("Building the web app for production…", flush=True)
        subprocess.run([node, NEXT, "build"], cwd=WEB, check=True)
        # Match the standalone directory layout used by frontend/Dockerfile.
        standalone = WEB / ".next" / "standalone"
        for assets in ("public", ".next/static"):
            shutil.copytree(WEB / assets, standalone / assets, dirs_exist_ok=True)
        web_env.update(HOSTNAME="127.0.0.1", PORT="3000")
        web_command = [node, standalone / "server.js"]
    processes = []
    try:
        processes.append(subprocess.Popen([*api, "runserver", "127.0.0.1:8000", "--noreload"], cwd=API))
        processes.append(subprocess.Popen(web_command, cwd=WEB, env=web_env))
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
