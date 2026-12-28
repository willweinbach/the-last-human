"""Keep the breaker’s two virtual light rectangles out of the clear guard.

Batch 329 supplies the visible diffusers. Their opaque frost would block an
embedded light. The calibrated 36 × 132 mm sources are wider than the 11 mm
lenses, so retain their existing spread, aim, energy and specular response.

Projecting source 208 through the 9 mm guard (IOR 1.518) overlaps the white
rectangle in the v003 G17 photograph by 99.87% intersection over union. It
disappears with the guard open in T17, while both physical lenses remain.
"""

from math import dist


def apply(CampusScene):
    """Adjust transmission rays for the two work lights only. Safe to repeat."""
    objects = CampusScene.objects
    housing = objects.get("329   equipment · kill")
    guard = objects.get("065   equipment · kill   /   glass   ⚙")
    if (housing is None or housing.type != "MESH" or guard is None
            or guard.type != "MESH"
            or not any(slot.name.startswith("Surface   /   frost")
                       for slot in housing.material_slots)):
        raise ValueError("Missing Campus breaker guard or physical diffusers")

    # Check both original lights before touching either. The two share a
    # function and face opposite directions across the lever's travel.
    pair = []
    for number, y in ((207, -6.336), (208, -6.864)):
        name = f"plant · work · {number}"
        light = objects.get(name)
        if (light is None or light.type != "LIGHT" or light.parent is not None
                or light.data.type != "AREA" or light.data.shape != "RECTANGLE"
                or dist(light.location, (19.837, y, 1.542)) > 1e-5
                or dist((light.data.size, light.data.size_y), (.036, .132)) > 1e-5
                or not hasattr(light, "visible_transmission")):
            raise ValueError(f"Unexpected Campus breaker light {name}")
        pair.append(light)

    changed = {light.name: int(light.visible_transmission) for light in pair}
    for light in pair:
        if changed[light.name]:
            light.visible_transmission = False
    return changed
