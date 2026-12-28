"""Compare Kestrel shot records and PNG headers. No Blender or pixel decode required."""
from collections import Counter, defaultdict
from fractions import Fraction
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
import re

from PIL import Image, ImageCms


ROOT = Path(__file__).resolve().parents[1]
SOURCES = {"original": "04 Comparisons/01 Original", "photography": "03 Photography"}
DEST = ROOT / "01 Audit/Swarm"
KEY = re.compile(r"^([A-Z]\d{2,})(?:\s|$)")
FIELDS = ("frame", "origin", "rotation", "lens", "scene", "width", "samples",
          "threshold", "condition", "stage_override", "exposure")


def png_text(value):
    # Blender writes UTF-8 into PNG tEXt chunks, which Pillow reads as Latin-1.
    try:
        return value.encode("latin1").decode("utf8")
    except (UnicodeError, AttributeError):
        return value


def header(path):
    with path.open("rb") as stream:
        prefix = stream.read(25)
        stream.seek(-12, 2)
        if stream.read() != bytes.fromhex("00000000 49454e44 ae426082"):
            raise ValueError("No complete PNG end marker")
        stream.seek(0)
        with Image.open(stream, formats=["PNG"]) as image:
            w, h = image.size
            info = image.info
            icc = info.get("icc_profile")
            color = {key: info[key] for key in ("srgb", "gamma") if key in info}
            if "chromaticity" in info:
                color["chromaticity"] = list(info["chromaticity"])
            if icc:
                profile = ImageCms.getOpenProfile(BytesIO(icc))
                color["icc_name"] = ImageCms.getProfileDescription(profile).strip()
                color["icc_sha256"] = sha256(icc).hexdigest()
            ratio = Fraction(w, h)
            return dict(width=w, height=h, aspect=f"{ratio.numerator}:{ratio.denominator}",
                        mode=image.mode, bit_depth=prefix[24], color=color,
                        frame=int(info["Frame"]) if info.get("Frame") else None,
                        camera=png_text(info.get("Camera")), scene=png_text(info.get("Scene")),
                        stage=Path(png_text(info.get("File", ""))).name,
                        samples=int(info.get("cycles.ViewLayer.samples", 0)) or None)


def capture(path, row):
    result = {"path": path.relative_to(ROOT).as_posix(), "issues": []}
    issues = result["issues"]
    try:
        png = result["png"] = header(path)
    except (OSError, ValueError, ImageCms.PyCMSError) as exc:
        issues.append(f"PNG unreadable or unfinished ({exc})")
        return result
    if not row:
        issues.append("Missing render record")
        return result
    record = result["log"] = {k: row[k] for k in FIELDS if k in row}
    record["stage"] = Path(row.get("file") or "").name
    for k in ("frame", "width", "stage", "scene", "samples"):
        if png[k] is not None and record.get(k) is not None and png[k] != record[k]:
            issues.append(f"PNG and render record disagree on {k}")
    for k in ("origin", "rotation"):
        xyz = record.get(k)
        if not isinstance(xyz, list) or len(xyz) != 3 or not all(
            isinstance(v, (float, int)) and math.isfinite(v) for v in xyz
        ):
            issues.append(f"Invalid camera {k}")
    if not isinstance(record.get("frame"), int):
        issues.append("Invalid frame")
    if not isinstance(record.get("lens"), (int, float)) or not 0 < record["lens"] < math.inf:
        issues.append("Invalid lens")
    return result


def inventory(folder, warnings):
    images = defaultdict(list)
    logs = {}
    for path in sorted((ROOT / folder).rglob("render.jsonl")):
        for n, line in enumerate(path.read_text(encoding="utf8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
                # optics.py appends a new record on every redraw.
                logs[path.parent, row["name"]] = row
            except (ValueError, TypeError, KeyError):
                warnings.append(f"Invalid record in {path.relative_to(ROOT)} line {n}")
    for path in sorted((ROOT / folder).rglob("*.png")):
        match = KEY.match(path.stem)
        if match:
            images[match[1]].append(capture(path, logs.pop((path.parent, path.stem), None)))
    for directory, name in logs:
        if KEY.match(name):
            warnings.append(f"No PNG for {directory.relative_to(ROOT)}/{name}")
    return dict(images)


def compare(a, b):
    changes, unknown = [], []
    for source, fields in (("log", ("frame", "origin", "rotation", "lens")),
                           ("png", ("camera", "width", "height", "aspect", "mode", "bit_depth", "color"))):
        for field in fields:
            x, y = (shot.get(source, {}).get(field) for shot in (a, b))
            if x is None or y is None:
                unknown.append(field)
            elif field == "color" and any("icc_sha256" not in c and "srgb" not in c for c in (x, y)):
                unknown.append(field)
            elif x != y:
                changes.append(field)
    issues = [f"{side} {msg}" for side, item in zip(SOURCES, (a, b)) for msg in item["issues"]]
    before, after = a.get("log", {}), b.get("log", {})
    settings = [k for k in ("exposure", "condition", "stage_override", "samples", "threshold")
                if k in before and k in after and before[k] != after[k]]
    status = "different" if changes else "incomplete" if unknown or issues else "match"
    return dict(status=status, differences=changes, unavailable=unknown, issues=issues,
                render_setting_differences=settings)


def audit():
    warnings = []
    images = {side: inventory(folder, warnings) for side, folder in SOURCES.items()}
    original, photography = images["original"], images["photography"]
    pairs = {}
    for key in sorted(original.keys() & photography.keys()):
        if len(original[key]) != 1 or len(photography[key]) != 1:
            pairs[key] = dict(status="ambiguous", issues=["Duplicate shot key"])
        else:
            pairs[key] = compare(original[key][0], photography[key][0])
    for side in images.values():
        for key in side.keys() - pairs.keys():
            for item in side[key]:
                warnings.extend(f"{item['path']} · {msg}" for msg in item["issues"])
    return dict(summary=dict(Counter(p["status"] for p in pairs.values())), pairs=pairs,
                original_only=sorted(original.keys() - photography.keys()),
                photography_only=sorted(photography.keys() - original.keys()),
                warnings=sorted(warnings), images=images)


def png_label(png):
    if not png:
        return "unreadable"
    color = png["color"]
    profile = color.get("icc_name") or ("sRGB" if "srgb" in color else "unspecified")
    return (f"{png['width']}×{png['height']} ({png['aspect']}) "
            f"{png['bit_depth']}-bit {png['mode']} · {profile}")


def markdown(data):
    pairs, images = data["pairs"], data["images"]
    lines = ["# Kestrel 07 · Camera and PNG comparisons", "",
             f"**{data['summary'].get('match', 0)} of {len(pairs)} paired keys match.** "
             f"{len(data['original_only'])} original keys and {len(data['photography_only'])} "
             "photography keys have no counterpart.", "",
             "Pairs use the shot code. The latest local render record supplies frame, world position, "
             "Euler rotation and focal length. PNG headers supply camera name, dimensions, aspect, "
             "channel depth, mode and color tags. All comparisons use exact values, including ICC profile bytes. "
             "Scene labels, source files and render settings may differ. These checks do not compare pixels.", "",
             "| Shot | Original → photography | Camera | Frame | Lens (mm) | PNG | Result |",
             "| --- | --- | --- | --- | --- | --- | --- |"]
    for key, result in pairs.items():
        if result["status"] == "ambiguous":
            lines.append(f"| {key} | — | — | — | — | — | Duplicate shot key |")
            continue
        a, b = (images[side][key][0] for side in SOURCES)
        def both(read):
            x, y = ("—" if value is None else str(value).replace("|", "\\|")
                    for value in (read(a), read(b)))
            return x if x == y else f"{x} → {y}"
        fields = [both(lambda i: Path(i["path"]).stem),
                  both(lambda i: i.get("png", {}).get("stage")),
                  both(lambda i: i.get("png", {}).get("camera")),
                  both(lambda i: i.get("log", {}).get("frame")),
                  both(lambda i: i.get("log", {}).get("lens")),
                  both(lambda i: png_label(i.get("png")))]
        details = result["differences"] + [f"missing {k}" for k in result["unavailable"]] + result["issues"]
        fields.append(" · ".join([result["status"].capitalize(), *details]))
        lines.append("| " + " | ".join(fields) + " |")
    changes = Counter(field for pair in pairs.values() for field in pair.get("render_setting_differences", []))
    if changes:
        settings = ", ".join(f"{field.replace('_', ' ')} ({count})" for field, count in changes.items())
        lines.extend(["", f"Render settings that differ across pairs include {settings}. "
                      "Counts cover only settings present in both records."])
    lines.extend(["", "## Unpaired keys", ""])
    for side in SOURCES:
        labels = defaultdict(list)
        for key in data[side + "_only"]:
            for image in images[side][key]:
                png = image.get("png", {})
                labels[(png.get("stage", "Unknown"), png_label(png))].append(key)
        for (stage, label), keys in labels.items():
            lines.append(f"- **{side.capitalize()}** · {stage} · {label} · {', '.join(keys)}")
    if not data["original_only"] and not data["photography_only"]:
        lines.append("Every key has a counterpart.")
    if data["warnings"]:
        lines.extend(["", "## Input warnings", "", *["- " + w for w in data["warnings"]]])
    lines.extend(["", "See [Pairs.json](Pairs.json) for image paths, camera values, render settings and profile hashes.", ""])
    return "\n".join(lines)


if __name__ == "__main__":
    report = audit()
    DEST.mkdir(parents=True, exist_ok=True)
    (DEST / "Pairs.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    (DEST / "Pairs.md").write_text(markdown(report), encoding="utf8")
    print(f"{len(report['pairs'])} pairs", report["summary"], f"{len(report['warnings'])} input warnings")
    raise SystemExit(0 if report["pairs"] and set(report["summary"]) == {"match"} and not report["warnings"] else 1)
