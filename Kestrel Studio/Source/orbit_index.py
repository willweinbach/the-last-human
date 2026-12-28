"""Map the release checklist to the four supplementary Orbit projections.

Run with .local/signal-studio/bin/python. --check Approach tests just that
stage without publishing. Normal export requires three matching manifests.
"""

import argparse
import csv
import json
import os
import tempfile
from collections import Counter
from itertools import groupby
from pathlib import Path
from urllib.parse import quote

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "01 Audit" / "Release"
ORBIT = ROOT / "Work" / "Orbit"
FOLDERS = {"Incident": "Incident39", "Approach": "Approach43", "Campus": "Campus04"}
VIEWS = ("Plan", "Return", "Face", "Underside")
PHASES = ("Phase 2 Plan", "Phase 2 Return", "Phase 3 Face", "Phase 3 Underside")
HEADER = ["Stage", "Object ID", "Type", "Object data", "Object render flag", "Geometry",
          "Page", "Column", "Row", "Triangles", "Points",
          *(f"{label} px" for label in PHASES), "Orbit issues", "Sparse views (1–17 px)",
          "Rest fallback", "Audit flags", "Unresolved direct links", "Source", "Checklist row",
          "Manifest", "JSON pointer", "Evidence basis", *(f"{view} drawing" for view in VIEWS)]
EVIDENCE = {"helper": "helper metadata", "surface": "isolated technical projection",
            "point host": "technical point mask", "unprojected": "unavailable"}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def read(path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def relative(path):
    return os.path.relpath(path, RELEASE)


def drawing(folder, page, view):
    return folder / f"{page:03d} {view}.png"


def check_cells(path, cols, rows, side, batch):
    """Examine one RGB sheet at a time. Ignore the top and left grid lines."""
    with Image.open(path) as sheet:
        if (sheet.format, sheet.mode, sheet.size) != ("PNG", "RGB", (cols * side, rows * side)):
            raise ValueError("unexpected PNG format or dimensions")
        sheet.verify()
    measured = []
    with Image.open(path) as sheet:
        sheet.load()
        for i, entry in enumerate(batch):
            y, x = divmod(i, cols)
            box = (x * side + 1, y * side + 1, (x + 1) * side, (y + 1) * side)
            cell = sheet.crop(box)
            if entry["geometry"] == "point host":
                # Match the green channel test in turns.py for the host masks.
                measured.append(cell.histogram()[256 + 214])
            else:
                # Count non-slate pixels, a separate measurement from the
                # rasterizer, which can shade a surface the same color as slate.
                palette = cell.getcolors(side * side)
                background = next((n for n, rgb in palette if rgb == (93, 105, 119)), 0)
                measured.append((side - 1) ** 2 - background)
    return measured


class Stage:
    def __init__(self, folder, source, expected):
        self.folder = folder
        self.source = source
        self.manifest = folder / "Objects.json"
        self.changed = self.manifest.stat().st_mtime_ns
        data = read(self.manifest)
        require(Path(data["file"]).parts[-3:] == Path(source).parts[-3:],
                f"Wrong source in {self.manifest}")
        require(tuple(data["views"]) == VIEWS, f"Unexpected view order in {folder.name}")
        self.cols, self.rows, self.side = data["columns"], data["rows"], data["side"]
        self.per = self.cols * self.rows
        entries, helpers = data["entries"], data["helpers"]
        require(data["objects"] == expected == len(entries) + len(helpers),
                f"{folder.name} has {len(entries)} of {expected - len(helpers)} drawing entries")
        self.objects = {}
        self.totals = Counter(objects=expected, helpers=len(helpers), entries=len(entries))
        self.pages = (len(entries) + self.per - 1) // self.per
        self.unavailable = {}
        self.focus = []
        for i, (name, kind) in enumerate(helpers):
            require(kind in ("CAMERA", "LIGHT", "EMPTY"), f"Unexpected helper {name} {kind}")
            self.objects[name] = dict(type=kind, geometry="helper", pointer=f"/helpers/{i}")
            self.totals[kind] += 1
        for i, entry in enumerate(entries):
            name = entry["object"]
            page, offset = divmod(i, self.per)
            row, col = divmod(offset, self.cols)
            require(entry["number"] == i + 1 and entry["page"] == page + 1
                    and entry.get("row", row + 1) == row + 1 and entry.get("col", col + 1) == col + 1,
                    f"Inconsistent drawing position for {name}")
            entry.update(row=row + 1, col=col + 1, pointer=f"/entries/{i}", issues=[], sparse=[])
            self.objects[name] = entry
            self.inspect(entry)
        require(len(self.objects) == expected, f"Duplicate object IDs in {folder.name}")
        for page in range(1, self.pages + 1):
            batch = entries[(page - 1) * self.per:page * self.per]
            for view_idx, view in enumerate(VIEWS):
                path = drawing(folder, page, view)
                try:
                    measured = check_cells(path, self.cols, self.rows, self.side, batch)
                except (OSError, ValueError, SyntaxError, EOFError) as exc:
                    self.unavailable[path] = "missing" if not path.is_file() else f"unreadable ({exc})"
                    for obj in batch:
                        obj["issues"].append(f"{view} sheet unavailable")
                    continue
                for obj, ink in zip(batch, measured):
                    stated = obj["pixels"][view_idx]
                    if not ink:
                        obj["issues"].append(f"{view} blank cell")
                        self.totals["blank"] += 1
                    if type(stated) is int and ink != stated:
                        obj["issues"].append(f"{view} PNG marks {ink} vs manifest {stated}")
                        self.totals["differences"] += 1
                self.totals["sheets"] += 1
        self.totals["issues"] = sum(bool(e["issues"]) for e in entries)

    def inspect(self, entry):
        counts, issues = self.totals, entry["issues"]
        geometry = entry.setdefault("geometry", "unprojected")
        counts[geometry] += 1
        if entry.get("flag"):
            issues.append(entry["flag"])
            counts["flagged"] += 1
        if entry.get("rest"):
            counts["rest"] += 1
        if geometry == "surface":
            if not entry.get("triangles"):
                issues.append("no triangles recorded")
        elif geometry == "point host":
            if not entry.get("points"):
                issues.append("no points recorded")
        else:
            issues.append("geometry unavailable")
        values = entry.get("pixels", [])
        if len(values) != len(VIEWS):
            issues.append("pixel counts unavailable")
            values = [None] * len(VIEWS)
        entry["pixels"] = values
        for view, pixels in zip(VIEWS, values):
            if type(pixels) is not int or not 0 <= pixels <= self.side ** 2:
                counts["invalid"] += 1
                if "pixel counts unavailable" not in issues:
                    issues.append(f"{view} invalid pixel count")
            elif not pixels:
                issues.append(f"{view} zero pixels")
                counts[view] += 1
            elif pixels < 18:
                entry["sparse"].append(view)
        if len(entry["sparse"]) == len(VIEWS):
            counts["sparse " + geometry] += 1

    def row(self, obj, line):
        name, kind = obj["Object ID"], obj["Type"]
        entry = self.objects.pop(name, None)
        require(entry is not None, f"Duplicate or unmatched checklist ID {name!r}")
        require(obj["Source"] == self.source and entry.get("type", kind) == kind
                and entry.get("data", obj["Object data"]) == obj["Object data"]
                and ("hidden_render" not in entry or
                     str(not entry["hidden_render"]) == obj["Object render flag"]),
                f"Checklist and manifest disagree for {self.folder.name} {name!r}")
        links = [""] * len(VIEWS)
        if entry["geometry"] != "helper":
            for i, view in enumerate(VIEWS):
                path = drawing(self.folder, entry["page"], view)
                if path not in self.unavailable:
                    links[i] = relative(path)
            reasons = list(entry["issues"])
            if entry.get("rest"):
                reasons.append("rest fallback")
            if entry["geometry"] == "surface" and len(entry["sparse"]) == len(VIEWS):
                reasons.append("sparse surface")
            if reasons:
                self.totals["focus"] += 1
                if len(self.focus) < 100:
                    self.focus.append((entry, links, reasons, line))
        return [
            obj["Stage"], name, kind, obj["Object data"], obj["Object render flag"], entry["geometry"],
            *(entry.get(k, "") for k in ("page", "col", "row", "triangles", "points")),
            *entry.get("pixels", [""] * len(VIEWS)), " | ".join(entry.get("issues", [])),
            ", ".join(entry.get("sparse", [])), "yes" if entry.get("rest") else "",
            obj["Audit flags"], obj["Unresolved direct links"], self.source,
            f"Checklist.csv#row={line}", relative(self.manifest), entry["pointer"],
            EVIDENCE.get(entry["geometry"], "unavailable"), *links,
        ]


def table_text(value):
    return value.replace("|", "\\|").replace("\n", " ")


def report(stages):
    total = sum((s.totals for s in stages), Counter())
    lines = [
        "# Orbit · supplementary technical drawings",
        "",
        "[Object index](Orbit.csv) · [Release checklist](Checklist.csv) · "
        "[Projection setup](../../Source/turns.py) · [Rasterizer](../../Source/inspection.cpp) · "
        "[Index generator](../../Source/orbit_index.py)",
        "",
        f"The index matches {total['objects']:,} release objects by stage and exact Blender name. "
        "These isolated projections show shape and orientation. They provide no Cycles lighting, "
        "material, motion or visual approval evidence. The checklist links to prior Cycles records.",
        "",
        "**Phase 2** uses the placed orientation for Plan and Return. "
        "**Phase 3** uses the object's scale without its scene rotation for Face and Underside. "
        "Each drawing fits its cell independently. A point host shows a dot mask of source positions. "
        "Instanced foliage and other generated forms are outside that mask.",
        "",
        "| Release stage | Objects | Surfaces | Point hosts | Helpers | Unprojected | Sheets read |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for stage in [*stages, None]:
        t = stage.totals if stage else total
        label = Path(stage.source).stem if stage else "**Total**"
        lines.append(f"| {label} | {t['objects']:,} | {t['surface']:,} | {t['point host']:,} | "
                     f"{t['helpers']:,} | {t['unprojected']:,} | {t['sheets']:,} |")
    lines.extend([
        "",
        f"Helpers include {total['CAMERA']:,} cameras, {total['LIGHT']:,} lights and "
        f"{total['EMPTY']:,} empties. They have manifest references and no projected cells. "
        "Blank pixel fields on helper rows are intentional. Drawings can include hidden objects. "
        "The render flag records the individual object's setting at audit time.",
        "",
        "## Drawing checks",
        "",
        "The CSV preserves the four manifest pixel counts for each drawing. The file check reads "
        "the PNGs, validates their dimensions and counts non-slate pixels inside each surface cell "
        "and green marks on point masks. It excludes grid lines. A surface shaded exactly like "
        "the background can produce a difference from the rasterizer count.",
        "",
        "| Stage | Zeros (Plan / Return / Face / Underside) | Missing or invalid counts | "
        "Blank cells | Pixel differences | Unavailable sheets | Objects with issues |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ])
    for stage in stages:
        t = stage.totals
        lines.append(f"| {Path(stage.source).stem} | " + " / ".join(str(t[k]) for k in VIEWS) +
                     f" | {t['invalid']} | {t['blank']} | {t['differences']} | "
                     f"{len(stage.unavailable)} | {t['issues']} |")
    lines.extend([
        "",
        "Use **Orbit issues** for projection failures and **Audit flags** for the separate "
        "geometry and setup checks. **Rest fallback** marks alternate geometry used when "
        "the evaluated object was unavailable.",
        "",
        "The index marks views with 1–17 pixels as sparse to help prioritize closer inspection. "
        "This is a reading aid. A small footprint alone does not establish a defect.",
        "",
        "| Stage | Surfaces sparse in all four views | Point hosts sparse in all four views | Rest fallback |",
        "| --- | ---: | ---: | ---: |",
    ])
    for stage in stages:
        t = stage.totals
        lines.append(f"| {Path(stage.source).stem} | {t['sparse surface']} | "
                     f"{t['sparse point host']} | {t['rest']} |")
    if total["focus"]:
        lines.extend([
            "",
            "## Closer inspection",
            "",
            "Each sheet link selects the largest available projection by pixel count. "
            "Counts follow Plan, Return, Face and Underside in that order. "
            "The CSV also identifies sparse point masks and individual sparse views.",
            "",
            "| Stage | Object | Sheet | Column | Row | Pixels | Reason |",
            "| --- | --- | --- | ---: | ---: | --- | --- |",
        ])
        for stage in stages:
            for entry, links, reasons, line in sorted(stage.focus, key=lambda x: x[0]["number"]):
                pixels = entry["pixels"]
                counts = " / ".join(str(n) if n is not None else "–" for n in pixels)
                options = [i for i, n in enumerate(pixels) if type(n) is int and n > 0 and links[i]]
                sheet = "–"
                if options:
                    best = max(options, key=lambda i: pixels[i])
                    sheet = f"[{entry['page']:03d} {VIEWS[best]}]({quote(links[best])})"
                label = table_text(entry["object"])
                lines.append(f"| {Path(stage.source).stem} | [{label}](Orbit.csv#row={line}) | "
                             f"{sheet} | {entry['col']} | {entry['row']} | {counts} | "
                             f"{table_text(', '.join(reasons))} |")
        if total["focus"] > sum(len(stage.focus) for stage in stages):
            lines.extend(["", "This table shows up to 100 objects per stage. See Orbit.csv for all rows."])
    lines.extend([
        "",
        "## Sheet directory",
        "",
        "Use the page, column and row from the object index. Columns count from the left "
        "and rows from the top, both starting at 1. CSV file paths resolve from this folder, "
        "except for the project-relative Source. The JSON pointer selects the matching "
        "entry or helper inside the linked manifest.",
    ])
    for stage in stages:
        lines.extend([
            "",
            f"### {Path(stage.source).stem}",
            "",
            f"[Objects.json]({quote(relative(stage.manifest))}) · "
            f"{stage.cols} columns × {stage.rows} rows · {stage.side} px per cell edge",
            "",
            "| Page | Phase 2 | Phase 2 | Phase 3 | Phase 3 |",
            "| ---: | --- | --- | --- | --- |",
        ])
        for page in range(1, stage.pages + 1):
            cells = [f"{page:03d}"]
            for view in VIEWS:
                path = drawing(stage.folder, page, view)
                if path in stage.unavailable:
                    cells.append(f"{view} unavailable")
                else:
                    cells.append(f"[{view}]({quote(relative(path))})")
            lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines) + "\n"


def export(stream, selected=None):
    manifest = read(RELEASE / "index.json")
    require(not manifest["failed"], "Release contains failed audits")
    sources = {e["source"]: e["objects"] for e in manifest["assets"]}
    require(len(sources) == len(manifest["assets"]) == len(FOLDERS), "Expected three release sources")
    writer = csv.writer(stream)
    writer.writerow(HEADER)
    stages, seen = [], set()
    with (RELEASE / "Checklist.csv").open(encoding="utf-8", newline="") as f:
        rows = enumerate(csv.DictReader(f), 2)
        for name, group in groupby(rows, key=lambda pair: pair[1]["Stage"]):
            require(name in FOLDERS and name not in seen, f"Unexpected checklist stage {name}")
            seen.add(name)
            if selected and name != selected:
                continue
            folder = FOLDERS[name]
            version = int(folder[len(name):])
            source = f"Kestrel Studio/02 Stages/{name} v{version:03d}.blend"
            require(source in sources, f"Wrong version for {name}")
            stage = Stage(ORBIT / folder, source, sources[source])
            for number, obj in group:
                writer.writerow(stage.row(obj, number))
            require(not stage.objects, f"{name} has {len(stage.objects)} IDs outside the checklist")
            stages.append(stage)
            print(folder, dict(stage.totals), f"unavailable sheets {len(stage.unavailable)}", flush=True)
    require(seen == set(FOLDERS), "Missing checklist stage")
    for stage in stages:
        require(stage.manifest.stat().st_mtime_ns == stage.changed,
                f"Manifest changed during export for {stage.folder.name}")
    return stages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", choices=FOLDERS, help="verify one stage without writing")
    args = parser.parse_args()
    if args.check:
        with open(os.devnull, "w", encoding="utf-8", newline="") as stream:
            stages = export(stream, args.check)
    else:
        inputs = [RELEASE / name for name in ("Checklist.csv", "index.json")]
        modified = [p.stat().st_mtime_ns for p in inputs]
        with tempfile.TemporaryDirectory(dir=RELEASE, prefix=".orbit-") as tmp:
            csv_path = Path(tmp) / "Orbit.csv"
            md_path = Path(tmp) / "Orbit.md"
            with csv_path.open("w", encoding="utf-8", newline="") as stream:
                stages = export(stream)
            with csv_path.open(encoding="utf-8", newline="") as stream:
                rows = csv.reader(stream, strict=True)
                require(next(rows) == HEADER, "Invalid CSV header")
                count = 0
                for row in rows:
                    require(len(row) == len(HEADER), f"Invalid row {rows.line_num}")
                    count += 1
                require(count == sum(s.totals["objects"] for s in stages), "Wrong row count")
            md_path.write_text(report(stages), encoding="utf-8")
            require(modified == [p.stat().st_mtime_ns for p in inputs], "Release changed during export")
            for path in (csv_path, md_path):
                path.replace(RELEASE / path.name)
            print(f"Published {count:,} rows and the sheet directory")
    if any(s.totals["issues"] or s.unavailable for s in stages):
        raise SystemExit("Projection issues detected. Inspect the affected drawing entries.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as exc:
        raise SystemExit(str(exc)) from exc
