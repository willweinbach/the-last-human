"""June's folded paper bird. Dimensions in metres, measured flat tip to tip."""
import bpy, math
from photography import surface, key


def crane(scene, origin, azimuth=0, span=.15, colour=(.96,.38,.022), flutter=0):
    pivot = bpy.data.objects.new('June • paper crane',None)
    scene.collection.objects.link(pivot)
    pivot.location = origin
    pivot.rotation_euler.z = azimuth
    pivot.scale = (span,)*3
    colors=[]
    for i, tint in enumerate([colour,tuple(v*.82 for v in colour),(.99,.67,.24),(.86,.26,.017)]):
        m=bpy.data.materials.new('Washi • %d'%i)
        m.use_nodes=True
        p=m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=(*tint,1)
        p.inputs['Roughness'].default_value=.72
        p.inputs['Subsurface Weight'].default_value=.034
        p.inputs['Subsurface Scale'].default_value=.00051
        p.inputs['Sheen Weight'].default_value=.11
        surface(m,98,.00017,.19,1.5)
        colors.append(m)
    def paper(name,pts,faces,indices):
        me=bpy.data.meshes.new(name)
        me.from_pydata(pts,[],faces)
        me.update()
        o=bpy.data.objects.new(name,me)
        scene.collection.objects.link(o)
        o.parent=pivot
        for m in colors: me.materials.append(m)
        for f,i in zip(me.polygons,indices):f.material_index=i
        shell=o.modifiers.new('Rice paper • 0.13 mm','SOLIDIFY')
        shell.thickness=.00013/span
        shell.material_offset=2
        roundover=o.modifiers.new('Pressed edge','BEVEL')
        roundover.width=.000065/span
        roundover.segments=2
        return o
    # Diamond body with a folded peak and a broad contact patch.
    paper('Keel',[(-.164,0,.092),(0,-.085,.055),(.164,0,.092),(0,.085,.055),
        (0,0,.228),(-.043,0,0),(0,-.028,0),(.043,0,0),(0,.028,0)],
        [(i,(i+1)%4,4) for i in range(4)]+[(i,i+5,5+(i+1)%4,(i+1)%4) for i in range(4)]+[(5,8,7,6)],
        [0,1,0,1,1,3,1,3,1])
    for h in (-1,1):
        # Leading and trailing pleats are separate facets.
        w=paper('Wing',[(-.161,0,.092),(0,.081*h,.058),(.161,0,.092),(.029,.5*h,.206),
             (-.135,.048*h,.112),(.114,.085*h,.112),(-.012,.07*h,.083)],
             [(0,4,6),(4,3,6),(6,3,5),(5,2,6),(0,6,1),(6,2,1)],
             [1,0,1,0,3,1])
        if flutter:
            for t in range(-4,200,2):
                key(w,'rotation_euler',t,(h*flutter*(math.sin(.121*t+h)+.23*math.sin(.34*t)),0,0))
        heel = .096*h
        paper('Reverse fold',[(heel,.027*h,.039),(.166*h,0,.108),(heel,-.027*h,.039),
              (.03*h,0,.021),(.308*h,0,.412 if h==-1 else .316),
              (.276*h,.008,.38) if h==-1 else (.32,0,.309)],
              [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],[1,0,3,1])
    paper('Beak',[(-.308,0,.412),(-.266,-.006,.355),(-.266,.006,.355),
                  (-.419,0,.30),(-.298,0,.346)],[(0,1,3),(2,0,3),(1,4,3),(4,2,3)],[0,1,3,3])
    return pivot
