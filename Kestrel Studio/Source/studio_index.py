"""Build 01 Audit/Index.md from saved audit and review records."""
import json
import os
import re
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote


def load(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}  # A review may still be writing its totals.


def first_line(path):
    with path.open(encoding="utf-8") as stream:
        text = stream.readline().strip()
    # Links in a report resolve against a different directory.
    return re.sub(r"!?\[([^]]*)\]\([^)]+\)", r"\1", text)


def ratio(row, field):
    if field in row and "drawable" in row:
        return f"{row[field]:,} / {row['drawable']:,}"
    return "—"


def build(audit):
    def link(path, label=None):
        label = (label or path.stem).replace("[", r"\[").replace("]", r"\]")
        url = quote(os.path.relpath(path, audit))
        return f"[{label}]({url}{'/' if path.is_dir() else ''})"

    def links(paths):
        return " · ".join(link(path, label) for path, label in paths if path.exists())

    lines = ["# Kestrel 07 · Audit index", "", links([
        (audit / "Progress.md", "Progress log"),
        (audit.parent / "Studio guide.md", "Studio guide"),
        (audit / "Release.json", "Release record"),
    ])]
    lines += ["", "## Delivery", "",
              links([(audit.parent / "Release notes.md", "Release notes"),
                     (audit / "Delivery/Scope.md", "What was checked"),
                     (audit / "Delivery/Crosswalk.csv", "Assembled object index"),
                     (audit / "Delivery/Findings.json", "Geometry checks"),
                     (audit / "Transport.json", "Extracted copy"),
                     (audit / "Book.json", "Comparison PDF"),
                     (audit / "Photography.json", "Photographic ZIP")]),
              "", links([(audit / "Release/Checklist.csv", "Stage records"),
                         (audit / "Release/Orbit.md", "Four projections"),
                         (audit.parent / "Work/Islands/Gallery.html", "Small parts"),
                         (audit / "Swarm/Visual/Index.html", "269 visual reports"),
                         (audit / "Swarm/Visual/Closeout.md", "Follow-up checks")]),
              "", "The measurements below describe individual working stages. Final assembly checks and the supplemental geometry views are recorded separately above."]
    review = audit / "Review"
    rounds = sorted({p.stem for folder in (audit, review) for p in folder.glob("QC*")
                     if re.fullmatch(r"QC\d+", p.stem)}, key=lambda name: int(name[2:]))
    passes = ["Original", "Recon", "Build", "Initial", *rounds]
    passes += sorted(p.parent.name for p in audit.glob("*/index.json") if p.parent.name not in passes)
    indexes = {name: load(audit / name / "index.json").get("assets", []) for name in passes}

    if rounds:
        lines += ["", "## Recorded QC coverage", "",
                  "Counts come from saved review totals. A dash means no figure was recorded. "
                  "One isolated part can represent several linked objects. These counts apply only to the listed stages.",
                  "", "| Round | Stage | Set photos | Part sheets | In scene / drawable | Isolated / drawable |",
                  "| --- | --- | ---: | ---: | ---: | ---: |"]
        for name in rounds:
            totals = load(review / name / "Totals.json")
            stages = {Path(a["source"]).stem.split()[0]: Path(a["source"]).stem for a in indexes[name]}
            for role in dict.fromkeys([*stages, *totals]):
                row = totals.get(role, {})

                lines.append(f"| {name} | {stages.get(role, role)} | {row.get('set photos reviewed', '—')} "
                             f"| {row.get('part sheets reviewed', '—')} | {ratio(row, 'directly indexed in scene')} "
                             f"| {ratio(row, 'indexed in isolation')} |")
        lines.append("")
        for name in rounds:
            files = links([(review / f"{name}.json", "Review scope")] +
                          [(review / name / f, None) for f in ("Totals.json", "Images.csv", "Objects.csv", "Materials.csv")])
            if files:
                lines.append(f"- **{name}** · {files}")

    lines += ["", "## Audit records", ""]
    for name, assets in indexes.items():
        files = links([(audit / name / "index.json", "Index")] +
                      [(audit / f"{name} {f}", Path(f).stem.capitalize())
                       for f in ("objects.csv", "materials.csv", "motion.json", "glazing.json")])
        if files:
            stages = (f"{len(assets)} source entries" if name == "Original" and assets else
                      ", ".join(Path(a["source"]).stem for a in assets))
            lines.append(f"- **{name}** · {files}" + (f" · {stages}" if stages else ""))
    for group in (("Mechanisms", "Surface reports", "Branch study"),
                  ("Facility departments.json", "Site batches.json", "Lens returns.json"),
                  ("Source path exceptions.json", "dev08 glazing.json", "dev09 glazing.json")):
        files = links((audit / item, None) for item in group)
        if files:
            lines.append(f"- {files}")
    for path in sorted(audit.glob("*.md")):
        if path.name not in {"Index.md", "Progress.md"} and path.is_file():
            lines.append(f"- {link(path)}")

    swarm = audit / "Swarm"
    reports, tickets = [], defaultdict(list)
    for path in sorted(swarm.rglob("*.md")):
        if path.stem.lower() == "readme" or not path.is_file() or not path.stat().st_size:
            continue
        title = first_line(path)
        if path.parent == swarm / "Visual/reviews":
            match = re.match(r"(HIGH|MEDIUM|LOW|CLEAR|GAP)\b", title)
            level = match[1] if match else "Other"
            subject = title.removeprefix(level).strip(" ·•–—-")
            tickets[level].append(f"- {link(path)} · {subject[:110]}" + ("…" if len(subject) > 110 else ""))
        else:
            label = str(path.relative_to(swarm).with_suffix(""))
            data = links((path.with_suffix(ext), ext[1:].upper()) for ext in (".json", ".csv"))
            heading = re.sub(r"^#+\s*(Kestrel 07 [·•] )?", "", title) if title.startswith("#") else ""
            reports.append("- " + " · ".join(s for s in (link(path, label), heading, data) if s))
    if reports:
        lines += ["", "## Swarm reports", "", *reports]
    if tickets:
        lines += ["", "## Visual reviews", "",
                  "Each review covers the views named in its report. Severity reflects the reviewer’s assessment.", ""]
        for level in ("HIGH", "GAP", "MEDIUM", "LOW", "CLEAR", "Other"):
            if tickets[level]:
                lines += ["<details>", f"<summary>{level} · {len(tickets[level])}</summary>",
                          "", *tickets[level], "", "</details>", ""]
    return "\n".join(lines).rstrip() + "\n"


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "01 Audit"
    output = root / "Index.md"
    output.write_text(build(root), encoding="utf-8")
    print(output)
