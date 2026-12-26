"""The roof plant. Actual hollow inlet bells, blades with twist, and fixed guards."""
from .forming import *

def impeller(g):
    name='Exterior · driven fan airfoils'
    if name in bpy.data.meshes:return bpy.data.meshes[name]
    # Alternate the windward and leeward skin so the blunt root transitions
    # to a thin tip. Chord, camber and pitch vary along the span.
    v=[]
    faces=[]
    for j in range(6):
        phi=j*pi/3
        axis=Vector((cos(phi),sin(phi),0))
        chord=Vector((-sin(phi),cos(phi),0))
        start=len(v)
        n=17
        for i in range(12):
            u=i/11
            r=.117+.607*u
            length=.114+.136*sin(u*1.962)-.071*u**5
            beta=.712-.418*u
            sweep=-.178*u*u+.04*u
            for k in range(n):
                a=2*pi*k/n
                q=.5*(1-cos(a))
                camber=length*.041*4*q*(1-q)
                thick=.0097*(1.-u*.62)*(1.-.53*q)*sin(a)
                lateral=(q-.49)*length
                side=cos(beta)*lateral-sin(beta)*(camber+thick)
                height=sin(beta)*lateral+cos(beta)*(camber+thick)
                v.append(tuple(axis*r+chord*(side+sweep)+Vector((0,0,height))))
        for i in range(11):
            for k in range(n):
                a=start+i*n+k
                b=start+i*n+(k+1)%n
                faces.append((a,b,b+n,a+n))
        faces.extend((tuple(reversed(range(start,start+n))),tuple(range(start+11*n,start+12*n))))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(v,[],[tuple(reversed(f)) for f in faces])
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    mesh.materials.append(g.mat['alum'])
    return mesh

def assemble(g,x,y):
    with g.at((x,y,0)):
        # Upward-facing venturi, hollow through the mouth. Its outer foot lands
        # on the deck. Leave axial clearance above and below the rotating blade.
        with g.at(O,rot=(-pi/2,0,0)):
            turn(g,'iron',[(3.06,.97),(3.117,.972),(3.129,.947),(3.129,.882),
                           (3.116,.873),(3.06,.873),(3.06,.97)],48,False)
            turn(g,'fanZinc',[(3.123,.93),(3.156,.913),(3.19,.874),(3.252,.826),
                           (3.315,.796),(3.39,.786),(3.449,.792),(3.481,.797),
                           (3.502,.828),(3.519,.829),(3.522,.798),(3.515,.788),
                           (3.46,.778),(3.37,.772),(3.297,.786),(3.237,.817),
                           (3.176,.861),(3.12,.908),(3.123,.93)],56,False)
            turn(g,'graphite',[(3.066,.167),(3.1,.169),(3.184,.156),(3.211,.125)],32)
            turn(g,'steel',[(3.209,.082),(3.332,.081)],24)
            turn(g,'iron',[(3.29,.152),(3.311,.163),(3.369,.165),(3.393,.157),(3.415,.134)],36)
            for u,v in circle(8):
                with g.at((.111*u,-3.415,.111*v)):turn(g,'alum',[(0,.013),(.017,.013)],6)
            for u,v in circle(12):
                with g.at((.951*u,-3.118,.951*v)):turn(g,'steel',[(0,.014),(.016,.014)],6)
        p=g.pt((0,0,3.351))
        o=stage.object3('Roof fan · driven wheel',impeller(g),p)
        # Individual drives spin at slightly different steady speeds.
        rate=(248.+17.*sin(p.x*1.31+p.y*.63))*pi/30
        o['speed_rpm']=rate*30/pi
        theta=(p.x*1.213-p.y*.616)%pi
        for frame in (-2,123):
            stage.key(o,'rotation_euler',frame,(0.,0.,theta+(frame-1)*rate/24))
        # Constant angular velocity through the shutter on the first and last frame.
        for layer in o.animation_data.action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in bag.fcurves:
                        for key in curve.keyframe_points:key.interpolation='LINEAR'
        for j in range(1,13):
            r=.066*j
            z=3.626-.099*r
            g.wire('graphite',.0068,[(r*u,r*v,z) for u,v in circle(48)]+[(r,0,z)])
        for u,v in circle(10):
            g.round('zinc',(.072*u,.072*v,3.616),(.804*u,.804*v,3.543),.01,8)
            g.post('steel',.804*u,.804*v,3.518,3.558,.014,8)
        g.post('steel',0,0,3.601,3.633,.089,18,.084)
        g.post('graphite',0,0,3.632,3.647,.074,18,.067)

def mounts(g,w,length):
    for k in BOTH:
        y=k*length*.41
        for z in (.028,.304):
            g.box('zinc',(0,y,z),(w+.61,.289,.053),.004)
        g.box('iron',(0,y,.167),(w+.586,.026,.239))
        for j in BOTH:
            x=j*w*.423
            g.box('zinc',(x,y,.345),(.517,.361,.031),.005)
            g.box('rubber',(x,y,.39),(.47,.341,.061),.017)
            g.box('zinc',(x,y,.441),(.502,.36,.043),.006)
            for sign in BOTH:
                for q in BOTH:
                    g.post('steel',x+.208*sign,y+.139*q,.319,.494,.017,8)
                    g.post('iron',x+.208*sign,y+.139*q,.461,.486,.027,6)

