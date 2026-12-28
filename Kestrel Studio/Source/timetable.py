"""West waiting bay. A changeable two-colour sheet in a mitred aluminium case."""
from weatherkit import *


def _rails(a):
    # Millimetres from the perimeter inwards, then depth from the case centre.
    # The short return holds the gasket. Four separate mitres leave a fine joint.
    section = (
        (1, 10, iron), (0, 9, inox), (0, -9.6, inox), (.45, -10.55, al),
        (1.4, -11.3, al), (3.2, -11.3, inox), (3.8, -10.7, iron),
        (4.4, -10.7, iron), (5, -11.3, inox), (21, -11.3, al),
        (22, -10.7, inox), (26, -6.7, iron), (26, -4, iron),
        (21, -4, iron), (21, 10, iron),
    )
    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    count = len(section)
    for i, start in enumerate(corners):
        end = corners[(i + 1) % 4]
        first = len(a.V)
        for here, there in ((start, end), (end, start)):
            dx, dz = ((b - u) * .000095 for u, b in zip(here, there))
            for inset, depth, _ in section:
                a.V.append((here[0] * (.690 - inset * .001) + dx,
                            depth * .001, here[1] * (.368 - inset * .001) + dz))
        a.face(tuple(range(first, first + count)), iron)
        a.face(tuple(reversed(range(first + count, first + count * 2))), iron)
        for k, (_, _, finish) in enumerate(section):
            j = first + k
            n = first + (k + 1) % count
            a.face((j, j + count, n + count, n), finish)


def _case(c, parent):
    rail, tray, fix = Batch(), Batch(), Batch()
    _rails(rail)
    tray.plate(0, .007, 0, 1.3378, .006, .6938, cold, .001, .0003)
    # The plaster face at world Y .139 is +14 mm in case coordinates.
    for side in sides:
        for end in sides:
            x, z = .677 * side, .306 * end
            fix.cyl(x, .012, z, .009, .004, rub, 'y', 32, .00038)
            fix.cyl(x, .00135, z, .00255, .0253, inox, 'y', 20)
            fix.screw(x, -.0113, z, .00412, tin, ink, n=12,
                      phase=.27 * side + .35 * end, washer=True)
        # Resilient glazing tape on the inside of the return.
        tray.box(side * .6665, -.0035, 0, .0044, .001, .693, rub)
        tray.box(0, -.0035, side * .3445, 1.328, .001, .0044, rub)
    plates(c, parent, 'Shuttle case', [('Anodised mitres', rail, 0),
                                       ('Backing and seals', tray, 0),
                                       ('Sleeves and cup washers', fix, 0)])

    # The clear cover passes direct light through to the unlit print.
    pane = glass.copy()
    pane.name = '14  |  Timetable   •   acrylic cover'
    tree = pane.node_tree
    output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    rays = tree.nodes.new('ShaderNodeLightPath')
    rays.location = (270, -460)
    clear = tree.nodes.new('ShaderNodeBsdfTransparent')
    clear.location = (550, -170)
    mix = tree.nodes.new('ShaderNodeMixShader')
    mix.location = (800, 160)
    output.location = (1050, 160)
    tree.links.new(rays.outputs['Is Shadow Ray'], mix.inputs[0])
    tree.links.new(bsdf(pane).outputs[0], mix.inputs[1])
    tree.links.new(clear.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], output.inputs[0])
    cover = Batch()
    cover.plate(0, -.0015, 0, 1.3376, .003, .6936, pane, .001, .00023)
    cover.emit(c, 'Shuttle case   /   Removable cover', parent=parent)


def _print(c, parent):
    paper = mat('14  |  Timetable   •   ivory board', (.689, .641, .526), .684,
                stock='paper', span=.321, amp=.083, bump=.000029)
    pine = mat('14  |  Timetable   •   pine ink', (.033, .083, .071), .568,
               stock='pigment', span=.147, amp=.083, bump=.000016)
    tint = mat('14  |  Timetable   •   screened pine', (.246, .286, .241), .61,
               stock='paper', span=.321, amp=.092, bump=.000022)
    a = Batch()
    a.plate(0, .0037, 0, 1.336, .0006, .692, paper, .001, .000046)

    def write(body, x, z, size, colour=pine, face=1, align='CENTER', spacing=1):
        y = .003296 if colour == ivory else .003364
        lettering(c, body, (x, y, z), size, colour, face, parent=parent,
                  align=align, spacing=spacing, thick=.00009)

    def rule(z, width, height, colour):
        a.box(0, .00337, z, width, .00008, height, colour)

    rule(.265, 1.334, .158, pine)
    write('STAFF SHUTTLE', -.607, .264, .116, ivory, 0, 'LEFT', 1.065)
    write('KESTREL   /   07', .607, .285, .029, ivory, 1, 'RIGHT', 1.07)
    write('DAILY SERVICE', .607, .243, .029, ivory, 1, 'RIGHT', 1.07)

    # Each circle sits directly over the times for its stop. The filled
    # departure mark and the three chevrons read from left to right.
    stops = (('INTAKE', 0), ('SOUTH GATE', 3), ('CANYON ROAD', 17),
             ('VALLEY STATION', 42))
    rule(.126, .906, .0063, pine)
    for j, (stop, minutes) in enumerate(stops):
        x = (j - 1.5) * .302
        a.cyl(x, .003323, .126, .0159, .000088, pine, 'y', 48)
        a.cyl(x, .00327, .126, .0103, .000073, paper if j else amber, 'y', 48)
        if j:
            planar_sign(a, x - .151, .003318, .126,
                        [(-.009, .012), (.015, 0), (-.009, -.012)],
                        .000084, pine)
        write(stop, x, .067, .043, pine, 0, spacing=1.036)
        for row, hour in enumerate((2, 8, 14, 20)):
            hr, mn = divmod(hour * 60 + 30 + minutes, 60)
            write(f'{hr:02d}:{mn:02d}', x, -.025 - .081 * row, .067,
                  ink if j else pine)
    rule(.020, 1.212, .0032, pine)
    for i in range(3):
        rule(-.0655 - i * .081, 1.212, .00128, tint)
    a.emit(c, 'Staff shuttle   /   Route and printed rules', parent=parent)


def build(c):
    case = pack(c, 'Intake   /   Staff shuttle', (-8.54, .153, 1.82), pi)
    _case(c, case)
    _print(c, case)
    return case
