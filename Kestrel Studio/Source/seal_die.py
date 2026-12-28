"""Join identical edges of the third vent on two shared Campus v003 rectifiers.

Called from the revision pass on the reopened stage. No file I/O or saving.
"""
from collections import Counter
from pathlib import Path


# QC2 Campus v003 and Wing03. Width suffix, users, vertices, edges, rim edges,
# duplicate vertices. The 0.448 die is already closed.
_DIES = (
    ("0.479", 1, 18782, 36328, 184, 92),
    ("0.483", 59, 18742, 36322, 172, 52),
)
_PREFIX = "Rectifier   /   Fitted air and control "
_FACES = 17498


def _require(ok, message):
    if not ok:
        raise RuntimeError("Rectifier repair stopped - " + message)


def _faces(bm):
    # Ignore face indices and the first loop. Retain every corner in winding
    # order, the material slot, the smooth flag and multiplicity.
    result = Counter()
    for face in bm.faces:
        ring = tuple(tuple(v.co) for v in face.verts)
        start = ring.index(min(ring))
        result[face.material_index, face.smooth, ring[start:] + ring[:start]] += 1
    return result


def _targets(bm, rim_count, duplicates):
    rim = [edge for edge in bm.edges if edge.is_boundary]
    _require(len(rim) == rim_count, "unexpected boundary count")
    seen, targets = {}, {}
    for edge in rim:
        for v in edge.verts:
            key = tuple(v.co)
            x, y, z = key
            _require(-.022 < x < -.005 and -.01253 < y < -.01045
                     and -.014 < z < .069, "boundary outside vent three")
            first = seen.setdefault(key, v)
            if first != v:
                targets[v] = first
    _require(len(targets) == duplicates, "unexpected duplicate count")
    return targets


def apply():
    import bpy
    import bmesh
    from manifold import shape

    stage = Path(__file__).resolve().parents[1] / "02 Stages" / "Campus v003.blend"
    _require(Path(bpy.data.filepath).resolve() == stage and bpy.context.scene.get("campus"),
             "expected reopened Campus v003")
    allocated, pending, written = [], [], []
    try:
        for suffix, users, nv, ne, rim, duplicates in _DIES:
            d = bpy.data.meshes.get(_PREFIX + suffix)
            _require(d is not None and d.users == users and not d.is_editmode
                     and not d.library and not d.has_custom_normals
                     and not d.shape_keys and not d.uv_layers, "unexpected data on " + suffix)
            _require((len(d.vertices), len(d.edges), len(d.polygons)) == (nv, ne, _FACES),
                     "unexpected source counts on " + suffix)
            original = bmesh.new()
            allocated.append(original)
            original.from_mesh(d)
            fixed = original.copy()
            allocated.append(fixed)
            bmesh.ops.weld_verts(fixed, targetmap=_targets(fixed, rim, duplicates))
            fixed.normal_update()
            _require((len(fixed.verts), len(fixed.edges), len(fixed.faces)) ==
                     (nv - duplicates, ne - rim // 2, _FACES), "count mismatch on " + suffix)
            _require(all(e.is_manifold and e.is_contiguous for e in fixed.edges),
                     "open or reversed edge on " + suffix)
            _require(_faces(original) == _faces(fixed), "changed faces or winding on " + suffix)
            pending.append((d, original, fixed))

        # Validate both candidates before updating either linked mesh in place.
        for d, original, fixed in pending:
            written.append((d, original))
            fixed.to_mesh(d)
            d.update()
            meta, _ = shape(d)
            _require(len(d.polygons) == _FACES and meta.get("islands") == 116
                     and not any(meta[k] for k in ("open_shells", "winding_shells",
                                                  "backwards_edges", "inward_closed", "zero_volume")),
                     "post-write audit failed on " + d.name)
    except Exception:
        for d, original in written:
            original.to_mesh(d)
            d.update()
        raise
    finally:
        for bm in allocated:
            bm.free()
    print("Rectifier vents sealed, 2 shared meshes, 60 placements, 144 duplicates joined", flush=True)
