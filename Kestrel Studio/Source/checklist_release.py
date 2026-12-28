"""Export the three stage audits to 01 Audit/Release/Checklist.csv.

Run Source/check.sh Release with all three versioned stage paths first.
To rehearse without writing anything use --tag QC2 --dry-run.

One row per native object, including hidden objects, rigs, lights and cameras.
Flags follow ledger.py and describe raw data before modifiers. Equality is
limited to audit.py's recorded fields. These omit full geometry, complete
transforms, node graphs and file contents. Historical matches are by stage, exact object
name, type and data name. A linked specimen can cover multiple placements.
Paths are relative to the checklist, except the project-relative source.
No release photograph or human sign-off is inferred.
"""

import argparse
import csv
import io
import json
import re
import tempfile
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
AUDIT = ROOT / "01 Audit"
QC = ("QC1", "QC2", "QC3")
STAGES = ("Incident", "Approach", "Campus")
HEADER = [
    "Stage", "Object ID", "Type", "Object data", "Collections", "Object render flag",
    "Audit flags", "Asset status", "Direct image and font refs at audit",
    "Unresolved direct links", "Stage missing dependencies", "Baseline",
    "Change since baseline", "Changed audit fields", "Source", "Audit JSON pointer",
] + [f"{tag} prior {label}" for tag in QC
     for label in ("evidence", "review row", "specimen", "scene")]


def read(path):
    with path.open(encoding="utf-8") as stream:
        return json.load(stream)


def index(tag):
    manifest = read(AUDIT / tag / "index.json")
    if manifest["failed"]:
        raise ValueError(f"{tag} has failed audits {manifest['failed']}")
    result = {}
    for e in manifest["assets"]:
        src = Path(e["source"])
        match = re.fullmatch(r"(Incident|Approach|Campus) v(\d+)\.blend", src.name)
        if not match or match[1] in result or "duplicate" in e:
            raise ValueError(f"Unexpected or duplicate stage in {tag} {src}")
        if e["record"] != e["source"].replace("/", "__") + ".json":
            raise ValueError(f"Unexpected audit record for {src}")
        result[match[1]] = dict(e, tag=tag, version=int(match[2]))
    if tag == "Release" and set(result) != set(STAGES):
        raise ValueError("Release needs Incident, Approach and Campus in one audit")
    return result


def keyed(rows, label):
    lookup = {row["name"]: row for row in rows}
    if len(lookup) != len(rows):
        raise ValueError(f"Ambiguous {label} names")
    return lookup


class Snapshot:
    """Index a single stage. Ignore global user counts on linked data."""

    def __init__(self, entry):
        self.entry = entry
        data = read(AUDIT / entry["tag"] / entry["record"])
        if data["source"] != entry["source"]:
            raise ValueError(f"Source mismatch in {entry['record']}")
        for key in ("objects", "meshes", "materials", "actions", "dependencies"):
            if len(data[key]) != entry[key]:
                raise ValueError(f"{key} count mismatch in {entry['record']}")
        self.objects = keyed(data["objects"], "object")
        self.meshes = keyed(data["meshes"], "mesh")
        self.materials = keyed(data["materials"], "material")
        self.deps = keyed(data["dependencies"], "dependency")
        self.actions = {name: (keys, digest) for name, keys, digest in data["actions"]}
        self.collections = data["collections"]
        for item in data["materials"] + data["dependencies"]:
            item.pop("users", None)
        if len(self.actions) != len(data["actions"]) or entry["missing"] != sum(
                not dep["exists"] for dep in self.deps.values()):
            raise ValueError(f"Inconsistent audit in {entry['record']}")

    def links(self, obj):
        mats = {n: self.materials.get(n) for n in obj.get("slots", [])}
        images = {n for mat in mats.values() if mat for n in mat.get("maps", {}).values()}
        if obj.get("font") and obj["font"] not in ("Bfont", "Bfont Regular"):
            images.add(obj["font"])
        actions = {obj["action"], obj["data_action"]}
        actions.update(m.get("anim") for m in mats.values() if m)
        return {
            "mesh summary": self.meshes.get(obj["asset"]) if obj["kind"] == "MESH" else None,
            "material summaries": mats,
            "image and font records": {n: self.deps.get(n) for n in images},
            "action checksums": {n: self.actions.get(n) for n in actions if n},
            "collection render flags": {n: self.collections.get(n, {}).get("hidden")
                                        for n in obj["groups"]},
        }


def flags(obj, mesh):
    findings = []
    if mesh:
        if mesh["invalid_xyz"] or mesh["zero_normals"] or mesh["degenerate"]:
            findings.append("check area and normals")
        if mesh["loose_vertices"] or mesh["loose_edges"]:
            findings.append("loose geometry")
        if mesh["shared_over_two"]:
            findings.append("shared edge")
        if mesh["edge_boundaries"]:
            findings.append("open surfaces")
        if mesh["faces"] < 7 and not obj["modifiers"]:
            findings.append("simple form")
        if not mesh["materials"]:
            findings.append("no material")
        if any(uv and uv[-1] for uv in mesh["uv"].values()):
            findings.append("nonfinite UV")
    kind = obj["kind"]
    if kind == "CURVE" and not obj["caps"]:
        findings.append("uncapped spline")
    if min(obj["scale"]) < 0:
        findings.append("mirrored")
    if kind == "LIGHT" and not obj["shadow"]:
        findings.append("shadow disabled")
    if kind == "CAMERA" and not 16 < obj["lens"] < 135:
        findings.append("special lens")
    if kind == "FONT" and not obj.get("extrude"):
        findings.append("printed type")
    return ", ".join(findings)


def asset_status(obj, links):
    issues = []
    if obj["kind"] == "EMPTY" and not obj["asset"]:
        status = "empty, no data expected"
    elif not obj["asset"]:
        status = "data name absent"
        issues.append("object data")
    elif obj["kind"] == "MESH":
        status = "mesh record"
        if links["mesh summary"] is None:
            status = "mesh record absent"
            issues.append("mesh " + obj["asset"])
    else:
        status = "data named in object record"
    if "slots" in obj:
        slots = len(obj["slots"])
        status += f", {slots} material slot" + ("" if slots == 1 else "s")
    for key, label in (("material summaries", "material"), ("action checksums", "action")):
        for name, rec in links[key].items():
            if rec is None:
                issues.append(f"{label} {name or '(empty slot)'}")
    counts = Counter()
    for name, dep in links["image and font records"].items():
        if dep is None or not dep["exists"]:
            state = "unlisted" if dep is None else "missing"
            issues.append(f"{state} {name or '(unassigned image)'}")
        elif dep["packed"]:
            state = "packed"
        elif dep["source"] in ("GENERATED", "VIEWER") or not dep["path"]:
            state = "internal or pathless"
        else:
            state = "recorded present"
        counts[state] += 1
    refs = ", ".join(f"{counts[k]} {k}" for k in sorted(counts))
    return status, refs or "none listed", " | ".join(sorted(issues))


def compare(obj, links, old):
    if old is None:
        return "no earlier audit", ""
    previous = old.objects.get(obj["name"])
    if previous is None:
        return "name absent from baseline", ""
    fields = sorted(k for k in obj.keys() | previous.keys() if obj.get(k) != previous.get(k))
    before = old.links(previous)
    fields.extend(k for k in links if links[k] != before[k])
    return ("audit fields differ" if fields else "audit fields match"), ", ".join(fields)


class Review:
    """Use only the registered review rows and indexed images from coverage.py."""

    def __init__(self, tag, entries):
        self.tag = tag
        self.rows = {}
        self.detail_cells = {}
        self.images = set()
        folder = AUDIT / "Review" / tag
        if not (folder / "Objects.csv").is_file():
            return
        for role, entry in entries.items():
            work = ROOT / "Work" / tag
            register = work / "Parts" / role / "Register.json"
            parts = read(register) if register.is_file() else None
            if not parts or Path(parts["file"]).name != Path(entry["source"]).name:
                continue
            self.rows[role] = {}
            # Objects.csv lists the main board cell even when the winning view
            # is on a detail board. coverage.py joins those boards by master.
            detail = work / "Detail" / role / "Register.json"
            if detail.is_file():
                boards = read(detail)
                if boards["file"] != parts["file"]:
                    continue
                cells = {p["master"]: (p["page"], p["line"], p["column"])
                         for p in boards["parts"]}
                for p in parts["parts"]:
                    if p["master"] in cells:
                        for name in p["placed"]:
                            self.detail_cells[role, name] = cells[p["master"]]
        with (folder / "Objects.csv").open(encoding="utf-8", newline="") as f:
            # Objects.csv has repeated pixel and view columns. Use only unique labels.
            for number, row in enumerate(csv.DictReader(f), 2):
                stage, name = row["Stage"], row["Name"]
                if stage not in self.rows:
                    continue
                if name in self.rows[stage]:
                    raise ValueError(f"Duplicate {tag} review row for {stage} {name}")
                self.rows[stage][name] = (number, row)
        if (folder / "Images.csv").is_file():
            with (folder / "Images.csv").open(encoding="utf-8", newline="") as f:
                for row in csv.DictReader(f):
                    path = Path(row["File"])
                    if (path.parts[:2] == ("Work", tag) and ".." not in path.parts
                            and (ROOT / path).is_file()):
                        self.images.add(path)

    def image(self, stage, key):
        group, _, shot = key.partition("/")
        folder = {"part": f"Parts/{stage}", "detail": f"Detail/{stage}"}.get(group, group)
        path = Path("Work", self.tag, folder, shot.removesuffix(" (GN cell)") + ".png")
        return "../../" + path.as_posix() if path in self.images else ""

    def evidence(self, stage, obj, audit):
        rows = self.rows.get(stage)
        if not rows:
            return "no registered stage review", "", "", ""
        name = obj["name"]
        if name not in rows:
            return "no matching name", "", "", ""
        number, row = rows[name]
        prior = audit.objects.get(name)
        if (not prior or row["Type"] != prior["kind"] or row["Object data"] != (prior["asset"] or "")
                or row["Collection"] != " / ".join(prior["groups"])
                or row["Enabled at audit"] != str(prior["visible"])):
            return "review and prior audit disagree", "", "", ""
        if (prior["kind"], prior["asset"]) != (obj["kind"], obj["asset"]):
            return "name only, type or data differs", "", "", ""
        note = f"v{audit.entry['version']:03d} {row['Evidence']}"
        part, scene = row["Strongest specimen"], row["Strongest in scene"]
        if part:
            cell = (row["Proof page"], row["Row"], row["Column"])
            if part.startswith("detail/"):
                cell = self.detail_cells.get((stage, name))
            if cell and part.split("/")[1].split()[0] == f"{int(cell[0]):03d}":
                note += f", row {cell[1]} column {cell[2]}"
            if int(row["Instances of variant"]) > 1:
                note += f" ({row['Instances of variant']} placements)"
            if part.endswith(" (GN cell)"):
                note += " (GN cell)"
        specimen = self.image(stage, part) if part else ""
        view = self.image(stage, scene) if scene else ""
        if (part and not specimen) or (scene and not view):
            note += " (image unavailable or unindexed)"
        return note, f"../Review/{self.tag}/Objects.csv#row={number}", specimen, view


def export(tag, stream):
    current = index(tag)
    cycles = QC if tag == "Release" else QC[:QC.index(tag)]
    prior = {q: index(q) for q in cycles if (AUDIT / q / "index.json").is_file()}
    reviews = {q: Review(q, entries) for q, entries in prior.items()}
    writer = csv.writer(stream)
    writer.writerow(HEADER)
    expected = set()
    for stage, entry in current.items():
        snap = Snapshot(entry)
        history = {q: Snapshot(entries[stage]) for q, entries in prior.items()
                   if stage in entries and entries[stage]["version"] <= entry["version"]}
        last = max(history.values(), key=lambda x: (x.entry["version"], x.entry["tag"]), default=None)
        baseline = f"{last.entry['tag']} v{last.entry['version']:03d}" if last else ""
        changes, matches = Counter(), Counter()
        for i, (name, obj) in enumerate(snap.objects.items()):
            links = snap.links(obj)
            status, fields = compare(obj, links, last)
            changes[status] += 1
            row = [
                stage, name, obj["kind"], obj["asset"], " / ".join(obj["groups"]), obj["visible"],
                flags(obj, links["mesh summary"]), *asset_status(obj, links), entry["missing"],
                baseline, status, fields, entry["source"], f"{entry['record']}#/objects/{i}",
            ]
            for q in QC:
                if q not in history:
                    row.extend(("no eligible stage audit", "", "", ""))
                    continue
                notes = reviews[q].evidence(stage, obj, history[q])
                matches[q] += bool(notes[1])
                row.extend(notes)
            writer.writerow(row)
            expected.add((stage, name))
        dropped = len(last.objects.keys() - snap.objects.keys()) if last else 0
        print(f"{stage} v{entry['version']:03d}  {len(snap.objects):,} objects  baseline {baseline or 'none'}"
              f"  {dict(changes)}  {dropped} baseline names absent  prior rows {dict(matches)}")

    # Reparse the serialized CSV before publishing. Names can include commas and quotes.
    stream.seek(0)
    reader = csv.reader(stream, strict=True)
    if next(reader) != HEADER:
        raise ValueError("Invalid checklist header")
    for row in reader:
        if len(row) != len(HEADER) or (row[0], row[1]) not in expected:
            raise ValueError(f"Invalid or duplicate row {reader.line_num}")
        expected.remove((row[0], row[1]))
    if expected:
        raise ValueError(f"Checklist omitted {len(expected)} objects")
    return sum(e["objects"] for e in current.values())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tag", choices=(*QC, "Release"), default="Release")
    parser.add_argument("--dry-run", action="store_true", help="exercise the CSV round trip in memory")
    args = parser.parse_args()
    if not (AUDIT / args.tag / "index.json").is_file():
        parser.error(f"Missing {args.tag}/index.json. Run check.sh with all three stage paths first.")
    if args.dry_run:
        with io.StringIO(newline="") as stream:
            count = export(args.tag, stream)
        print(f"Dry run verified {count:,} rows. No files written.")
        return
    if args.tag != "Release":
        parser.error("Historical tags require --dry-run")
    output = AUDIT / "Release" / "Checklist.csv"
    tmp = tempfile.NamedTemporaryFile(mode="w+", dir=output.parent, suffix=".csv",
                                      encoding="utf-8", newline="", delete=False)
    try:
        with tmp:
            count = export(args.tag, tmp)
        Path(tmp.name).replace(output)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
    print(f"Verified {count:,} rows in {output}. Historical evidence only.")


if __name__ == "__main__":
    main()
