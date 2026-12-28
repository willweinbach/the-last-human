"""Package Kestrel 07 after confirm_release.py has checked the reopened scene.

Run with Python 3.9+ from any directory. --plan inventories media without
opening an archive. --verify checks an existing ZIP and its sidecar.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import tempfile
import unicodedata
import zipfile


ROOT = Path(__file__).resolve().parents[1]
BLEND = ROOT / "Kestrel 07.blend"
REPORT = ROOT / "01 Audit" / "Release.json"
FINAL = BLEND.with_suffix(".zip")
SIDECAR = FINAL.with_name(FINAL.name + ".sha256")
SUMS = "SHA256SUMS"
DOCS = ("Studio guide.md", "Materials and credits.md")
CHUNK = 4 * 1024 * 1024


def require(ok, message):
    if not ok:
        raise ValueError(message)


def safe_name(name):
    parts = PurePosixPath(name).parts
    require(parts and (name == BLEND.name or name in DOCS or (parts[0] == "Media" and len(parts) > 1)),
            f"Unexpected archive path {name!r}")
    require(name == "/".join(parts) and ".." not in parts and
            not any(c in name for c in '\\:*?"<>|\r\n\0') and
            all(not p.startswith(".") and p == p.rstrip(" .") for p in parts),
            f"Nonportable path {name!r}")
    return name


def fingerprint(path):
    st = path.stat()
    return st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns


def media_inventory():
    media = ROOT / "Media"
    require(media.is_dir() and not media.is_symlink(), "Missing local Media folder")
    files, names = {}, set()
    for f in sorted(media.rglob("*")):
        if any(p.startswith(".") for p in f.relative_to(media).parts):
            continue
        require(not f.is_symlink(), f"External link in media {f}")
        if f.is_dir():
            continue
        name = safe_name(f.relative_to(ROOT).as_posix())
        key = unicodedata.normalize("NFC", name).casefold()
        require(key not in names, f"Case or Unicode path collision {name}")
        require(f.is_file() and f.stat().st_size, f"Empty or invalid file {name}")
        names.add(key)
        files[name] = f
    # Some Blender images only name the first file of an animated display.
    takes = [p for p in files.values() if p.name in ("take.json", "screen.json")]
    require(takes, "Missing playout metadata")
    frames = 0
    for take in takes:
        count = json.loads(take.read_text())["frames"]
        require(count > 0, f"Empty screen sequence {take}")
        frames += count
        for i in range(1, count + 1):
            frame = take.with_name(f"{i:04d}.png").relative_to(ROOT).as_posix()
            require(frame in files, f"Missing screen frame {frame}")
    size = sum(f.stat().st_size for f in files.values())
    print(f"Media  {len(files)} files, {size:,} bytes, {len(takes)} displays, {frames} frames", flush=True)
    return files


def release_inputs(files):
    require(BLEND.is_file() and not BLEND.is_symlink() and BLEND.stat().st_size,
            f"Missing assembled file {BLEND}")
    report = json.loads(REPORT.read_text())
    require(report.get("filename") == BLEND.name and report.get("status") == "pass",
            f"Review the Blender verification in {REPORT}")
    require(REPORT.stat().st_mtime_ns >= BLEND.stat().st_mtime_ns,
            "The blend changed since verification. Run confirm_release.py again.")
    deps = report["archive_files"]
    require(isinstance(deps, list) and deps, "The verification has no dependency list")
    inputs = {BLEND.name: BLEND, **{d:ROOT / d for d in DOCS}, **files}
    missing = {safe_name(n) for n in deps}.difference(inputs)
    require(not missing, f"Dependencies absent from archive inputs {sorted(missing)[:10]}")
    print(f"Blender verification  {len(set(deps))} dependencies accounted for", flush=True)
    return inputs


def digest(reader, writer=None):
    h = hashlib.sha256()
    while True:
        chunk = reader.read(CHUNK)
        if not chunk:
            return h.hexdigest()
        h.update(chunk)
        if writer is not None:
            writer.write(chunk)


def checksum_line(value, name):
    return f"{value}  {name}\n"


def file_hash(path):
    with path.open("rb") as reader:
        return digest(reader)


def write_zip(path, inputs):
    # Blender compressed the project, and nearly all media are PNG or JPEG.
    # Store them as-is. ZIP64 is required even with sub-4-GiB members.
    checks = {}
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_STORED, allowZip64=True) as z:
        for name, f in inputs.items():
            info = zipfile.ZipInfo.from_file(f, name)
            info.external_attr = 0o100644 << 16
            with f.open("rb") as source, z.open(info, "w") as member:
                checks[name] = digest(source, member)
        manifest = "".join(checksum_line(value, name) for name, value in checks.items())
        z.writestr(SUMS, manifest.encode("utf-8"))
    return checks


def verify_zip(path, expected=None):
    with zipfile.ZipFile(path, "r") as z:
        lines = z.read(SUMS).decode("utf-8").splitlines()
        listed = {}
        for line in lines:
            value, name = line.split("  ", 1)
            require(name not in listed, f"Duplicate manifest path {name}")
            listed[safe_name(name)] = value
        require(BLEND.name in listed and len(listed) > 1, "Incomplete project archive")
        require(z.namelist() == [*listed, SUMS], "ZIP and checksum manifest differ")
        if expected is not None:
            require(listed == expected, "Archived checksums differ from source checksums")
        for name, value in listed.items():
            with z.open(name) as f:
                require(digest(f) == value, f"SHA-256 verification failed for {name}")
    print(f"Verified  {len(listed)} payloads by SHA-256 and ZIP CRC", flush=True)


def package(inputs):
    before = {p: fingerprint(p) for p in [REPORT, *inputs.values()]}
    size = sum(v[2] for v in before.values())
    require(shutil.disk_usage(ROOT).free > size + 8 * 1024 * 1024, "Insufficient free disk space")
    # Build beside the destination. A failed read-back never replaces a valid archive.
    with tempfile.TemporaryDirectory(prefix=".pack-", dir=ROOT) as tmp:
        packed = Path(tmp) / FINAL.name
        sidecar = Path(tmp) / SIDECAR.name
        expected = write_zip(packed, inputs)
        digests=json.loads(REPORT.read_text())['file_digests']
        for name,h in digests.items():
            require(expected.get(name)==h,f"Reopened payload differs for {name}")
        verify_zip(packed, expected)
        line = checksum_line(file_hash(packed), FINAL.name)
        sidecar.write_text(line, encoding="utf-8")
        for f, initial in before.items():
            require(fingerprint(f) == initial, f"Input changed while packaging {f}")
        os.replace(packed, FINAL)
        os.replace(sidecar, SIDECAR)
    print(f"Ready  {FINAL}  {FINAL.stat().st_size:,} bytes")
    print(line, end="")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--plan", action="store_true", help="Read the media inventory only")
    group.add_argument("--verify", action="store_true", help="Recheck the published ZIP")
    args = parser.parse_args()
    if args.verify:
        require(SIDECAR.read_text() == checksum_line(file_hash(FINAL), FINAL.name),
                "ZIP checksum does not match its sidecar")
        verify_zip(FINAL)
    else:
        files = media_inventory()
        if not args.plan:
            package(release_inputs(files))


if __name__ == "__main__":
    main()
