"""Offline HeartBox Compose backups and isolated restores. Run from the repository root."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys


FILES = ("database.dump", "media.tar")
MOUNTS = {
    "db": ("postgres_data", "/var/lib/postgresql/data"),
    "backend": ("heartbox_media", "/app/media"),
}
PG = ["-h", "/var/run/postgresql", "-U", "heartbox", "-d", "heartbox"]

# Run as the app user with the normal migration entrypoint bypassed.
MEDIA = ["run", "--rm", "--no-deps", "-T", "--entrypoint", "python", "backend", "-c"]
SAVE_MEDIA = """
import sys, tarfile
with tarfile.open(fileobj=sys.stdout.buffer, mode="w|") as archive:
    archive.add("/app/media", arcname=".")
"""
LOAD_MEDIA = """
import pathlib, sys, tarfile
root = pathlib.Path("/app/media")
if any(root.iterdir()):
    sys.exit("The target media volume is not empty.")
with tarfile.open(fileobj=sys.stdin.buffer, mode="r|") as archive:
    for item in archive:
        path = pathlib.PurePosixPath(item.name)
        if path.is_absolute() or ".." in path.parts or not (item.isfile() or item.isdir()):
            sys.exit("Unexpected media archive entry.")
        archive.extract(item, path=root, filter="data")
"""


def output(*command):
    return subprocess.check_output(command, encoding="utf-8").strip()


def run(*command, **streams):
    subprocess.run(command, check=True, **streams)


def project(requested, *, recovering=False):
    compose = ["docker", "compose"]
    if requested is not None:
        if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", requested):
            raise ValueError("Invalid Compose project name.")
        compose += ["--project-name", requested]
    # Read resolved names without logging interpolated environment values.
    config = json.loads(output(*compose, "config", "--format", "json"))
    name = config["name"]
    if not name or (requested is not None and name != requested):
        raise ValueError("Unexpected Compose project name.")
    if recovering:
        network = config["networks"]["default"]
        if (network.get("external") or network.get("name") != f"{name}_default"
                or any(set(config["services"][service].get("networks", {})) != {"default"}
                       for service in MOUNTS)):
            raise ValueError("Recovery requires a private Compose project network.")
        if f"{name}_default" in output("docker", "network", "ls", "--format", "{{.Name}}").splitlines():
            raise ValueError("Target network already exists.")
    for service, (key, path) in MOUNTS.items():
        volume = config["volumes"][key]
        mounts = config["services"][service].get("volumes", [])
        if (volume["name"] != f"{name}_{key}" or volume.get("external")
                or volume.get("driver", "local") != "local" or volume.get("driver_opts")
                or len(mounts) != 1 or mounts[0].get("type") != "volume"
                or mounts[0].get("source") != key or mounts[0].get("target") != path
                or mounts[0].get("volume", {}).get("subpath")):
            raise ValueError(f"Expected a project-local {key} volume at {path}.")
    return compose, name


def checksums(directory):
    result = {}
    for filename in FILES:
        with (directory / filename).open("rb") as source:
            result[filename] = hashlib.file_digest(source, "sha256").hexdigest()
    return result


def backup(directory, requested):
    compose, name = project(requested)
    running = output(*compose, "ps", "--status", "running", "--services").splitlines()
    if "db" not in running:
        raise ValueError("Start the source database first.")
    for key, _ in MOUNTS.values():
        output("docker", "volume", "inspect", "--format", "{{.Name}}", f"{name}_{key}")
    directory.mkdir(mode=0o700)
    try:
        if "backend" in running:
            run(*compose, "stop", "--timeout", "120", "backend")
        with (directory / FILES[0]).open("xb") as dest:
            run(*compose, "exec", "-T", "db", "pg_dump", "-Fc", *PG, stdout=dest)
        with (directory / FILES[1]).open("xb") as dest:
            run(*compose, *MEDIA, SAVE_MEDIA, stdout=dest)
    finally:
        if "backend" in running:
            run(*compose, "start", "backend")
    # Only complete snapshots have a manifest.
    manifest = {"version": 1, "project": name, "sha256": checksums(directory)}
    with (directory / "manifest.json").open("x", encoding="utf-8") as dest:
        json.dump(manifest, dest, indent=2)


def restore(directory, requested):
    if not requested:
        raise ValueError("Specify a new target with --project-name.")
    manifest = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
    if manifest["version"] != 1 or manifest["project"] == requested:
        raise ValueError("Unsupported backup or target matches the source project.")
    if manifest["sha256"] != checksums(directory):
        raise ValueError("Backup checksum mismatch.")

    compose, name = project(requested, recovering=True)
    label = f"label=com.docker.compose.project={name}"
    for resource in ("container", "network", "volume"):
        flags = ["-a"] if resource == "container" else []
        if output("docker", resource, "ls", *flags, "-q", "--filter", label):
            raise ValueError(f"Target project already has {resource} resources.")
    # Also reject unlabelled volumes at either expected path.
    existing = set(output("docker", "volume", "ls", "-q").splitlines())
    if any(f"{name}_{key}" in existing for key, _ in MOUNTS.values()):
        raise ValueError("Target data volumes already exist.")

    run(*compose, "up", "--no-deps", "--wait", "db")
    tables = output(*compose, "exec", "-T", "db", "psql", *PG, "-XAt", "-c",
                    "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')")
    if tables != "0":
        raise ValueError("The target database is not empty.")
    with (directory / FILES[1]).open("rb") as source:
        run(*compose, *MEDIA, LOAD_MEDIA, stdin=source)
    with (directory / FILES[0]).open("rb") as source:
        run(*compose, "exec", "-T", "db", "pg_restore", "--single-transaction",
            "--no-owner", "--no-privileges", *PG, stdin=source)
    print(f"Restored {name}. Only the database is running.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("backup", "restore"))
    parser.add_argument("directory", type=Path)
    parser.add_argument("--project-name", help="Compose project. Required and must be new for restore.")
    args = parser.parse_args()
    operation = backup if args.action == "backup" else restore
    try:
        operation(args.directory, args.project_name)
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as exc:
        sys.exit(f"{args.action} failed: {exc}")


if __name__ == "__main__":
    main()
