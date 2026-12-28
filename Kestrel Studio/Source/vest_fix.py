"""Repair the lower vest bindings on a reopened Campus v003, in memory only."""

import numpy as np


VEST = "Held for collection   /   Folded vest and compressed underlayer"
SHELL = "25  |  Vest   •   shell fabric"
WEAVE = "25  |  Vest   •   storm blue"


def _read_slots(mesh):
    values = np.empty(len(mesh.polygons), dtype=np.int32)
    mesh.polygons.foreach_get("material_index", values)
    return values


def _binding_faces(mesh, slots, shell, weave):
    # vest.bind emits two 84 × 160 panels per layer and closed 9 × 135 bands.
    # Outer-shell artwork belongs only to the upper panel. Each lower band
    # uses the fabric grain and has no coordinates for the photographed print.
    if len(slots) != 79916 or len(mesh.loops) != 4 * len(slots):
        raise ValueError("Unexpected folded vest topology")
    register = mesh.uv_layers["Print register"]
    uv = np.empty((len(slots), 4, 2), dtype=np.float32)
    register.data.foreach_get("uv", uv.ravel())
    body = 2 * 84 * 160 + 2 * (84 + 160)
    band = 2 * 9 * 135 + 2 * (9 + 135)
    bands = np.r_[body:body + band, body + 2 * band:body + 3 * band]
    start = body + 4 * band + 84 * 160
    printed = np.arange(start, start + 84 * 160)
    if np.any(uv[bands] != 0) or not np.all(np.ptp(uv[printed], axis=1) > 0):
        raise ValueError("Unexpected vest print register")
    if not np.all(slots[printed] == shell) or not np.isin(slots[bands], [shell, weave]).all():
        raise ValueError("Unexpected vest shell or binding assignment")
    bad = np.flatnonzero((slots == shell) & (uv == 0).all(axis=(1, 2)))
    if not np.array_equal(bad, bands[slots[bands] == shell]):
        raise ValueError("An unregistered shell face lies outside the lower bindings")
    if np.count_nonzero(slots == shell) != len(printed) + len(bad):
        raise ValueError("Extra shell faces on the folded vest")
    return bad


def apply():
    """Use the existing storm-blue weave for the two lower strips. Return the edit count."""
    import bpy

    obj = bpy.data.objects[VEST]
    mesh = obj.data
    if mesh.name != VEST or mesh.users != 1 or obj.mode != "OBJECT":
        raise ValueError("Expected the single-user folded vest in Object Mode")
    shell = mesh.materials.find(SHELL)
    weave = mesh.materials.find(WEAVE)
    if min(shell, weave) < 0:
        raise ValueError("Missing vest material")
    before = _read_slots(mesh)
    target = _binding_faces(mesh, before, shell, weave)
    if not len(target):
        return 0

    expected = before.copy()
    expected[target] = weave
    try:
        for index in target:
            mesh.polygons[int(index)].material_index = weave
        mesh.update()
        after = _read_slots(mesh)
        if not np.array_equal(after, expected) or len(_binding_faces(mesh, after, shell, weave)):
            raise RuntimeError("Vest binding verification failed")
    except Exception:
        for index in target:
            mesh.polygons[int(index)].material_index = int(before[index])
        mesh.update()
        raise
    print(f"Vest bindings repaired on {len(target)} faces. All 13,440 printed faces preserved.")
    return len(target)
