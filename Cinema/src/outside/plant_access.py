"""Plant rooms, from the paving joint up to the head flashing."""
from .forming import *

OPENING=2.558
HEAD=2.604
JAMB=.055
INSIDE=OPENING*.5-JAMB
TOP=HEAD-JAMB
FRONT=-.177

def hinge(g,side,height):
    # A pair of hinge leaves on the two return faces. The five barrels alternate.
    with g.at((side*(INSIDE-.002),FRONT-.008,height)):
        for i in BOTH:
            g.box('steel',(i*.0013,.029,0),(.0026,.048,.126),.0006)
        g.post('iron',0,0,-.063,.063,.005,12)
        for n in range(5):
            z=-.063+n*.0252
            g.post('zinc' if n%2 else 'steel',0,0,z+.0007,z+.0245,.008,16)
            g.box('steel',(.0013*(-1)**n,.007,z+.0126),(.0026,.008,.023))
        for k in BOTH:
            g.post('chrome',0,0,.062*k-.002,.062*k+.002,.0082,12)
            g.post('iron',0,0,.0378*k-.0009,.0378*k+.0009,.0083,12)

def threshold(g):
    # The half saddle finishes flush on the inside and drains to the apron.
    yz=[(-.23,0),(-.229,.003),(-.184,.0117),(-.169,.0127),(-.098,.0127),(-.098,0)]
    loft(g,'alum',[[(x,y,z) for y,z in reversed(yz)] for x in (-INSIDE,INSIDE)])
    for i in range(13):
        y=-.179+.006*i
        g.round('alum',(-INSIDE,y,.0121),(INSIDE,y,.0121),.0013,8)
    for j in range(-4,5):
        g.post('zinc',j*.265,-.202,.007,.0095,.0045,12)
    # The slab sits just below the sill. Joint material separates it from
    # the foundation and extends to the edges.
    g.box('slab',(0,-1.533,-.0745),(3.222,2.894,.149),.008)
    g.box('rubber',(0,-.08,-.068),(3.216,.014,.135),.002)
    for side in BOTH:
        edge=side*(OPENING*.5+4.645)*.5
        g.box('cast0',(edge,-.23,.196),(4.645-OPENING*.5,.419,.72),.009)
        g.box('iron',(side*(OPENING*.5+.005),-.218,.268),(.01,.402,.551))
        g.box('slab',(side*(OPENING*.5+.161),-.617,-.054),(.322,.386,.108),.009)
    g.box('cast0',(0,.013,-.068),(OPENING,.166,.143),.003)

def profile(g):
    # Opposed folded jambs, with a separate stop and compressed door seal.
    for side in BOTH:
        xy=[(0,-.18),(.053,-.18),(.055,-.173),(.055,-.005),(.047,.002),
            (.003,.002),(0,-.005),(0,-.078),(-.016,-.078),(-.016,-.122),
            (0,-.122)]
        if side<0:xy.reverse()
        loft(g,'powder',[[(side*(INSIDE+x),y,z) for x,y in xy] for z in (0,HEAD)])
        g.box('rubber',(side*(INSIDE-.009),-.128,TOP/2),(.015,.013,TOP),.003)
        g.box('rubber',(side*(OPENING*.5+.003),-.118,HEAD/2),(.01,.018,HEAD),.003)
    g.box('powder',(0,-.09,TOP+JAMB*.5),(2*INSIDE,.18,JAMB),.002)
    g.box('powder',(0,-.098,TOP-.006),(2*INSIDE,.049,.014),.001)
    g.box('rubber',(0,-.128,TOP-.007),(2*INSIDE,.013,.014),.002)
    # Rain guard bent away from the seam at the head of the frame.
    yz=[(-.102,.065),(-.104,.065),(-.104,.033),(-.16,.031),(-.203,.026),
        (-.237,.015),(-.251,.003),(-.253,-.008),(-.251,-.008),(-.249,.002),
        (-.235,.013),(-.202,.024),(-.16,.029),(-.102,.031)]
    loft(g,'zinc',[[(x,y,z+HEAD) for y,z in yz] for x in (-1.359,1.359)])
    g.box('rubber',(0,-.099,HEAD+.049),(2.704,.008,.031),.001)
    for k in range(-5,6):tamper(g,(k*.248,-.104,HEAD+.049),.004)
    for side in BOTH:
        for z in (.282,1.001,1.71,2.369):hinge(g,side,z)

def furniture(g,side):
    # Bent pulls end in the two mounting rounds, with a mortise ring beside the active one.
    with g.at((side*.087,FRONT,1.105)):
        for j in BOTH:
            with g.at((0,0,j*.155)):
                turn(g,'black',[(0,.024),(.002,.024)],20)
                turn(g,'zinc',[(.002,.022),(.006,.021),(.011,.017)],20)
        p=[]
        for j in (-1,1):
            line=[(0,-.006,j*.155),(0,-.036,j*.155)]
            for i in range(7):
                a=pi*.5*i/6
                line.append((side*.033*(1-cos(a)),-.036-.033*sin(a),j*.155))
            line.append((side*.054,-.069,j*.155))
            for i in range(1,8):
                a=pi*.5*i/7
                line.append((side*(.054+.025*sin(a)),-.069,j*(.13+.025*cos(a))))
            p.extend(line if j<0 else line[::-1])
        g.wire('chrome',.011,p,2)
        if side==1:
            with g.at((0,0,.251)):
                turn(g,'rubber',[(0,.025),(.002,.025)])
                turn(g,'steel',[(.001,.024),(.005,.024),(.009,.02),(.009,.016)])
                turn(g,'iron',[(.008,.016),(.01,.016)])
                turn(g,'brass',[(.01,.014),(.012,.014),(.013,.011)])
                g.box('black',(0,-.013,.0005),(.0025,.001,.014),.0004)

def build(g,x):
    with g.at((x,9.15,.148)):
        threshold(g)
        profile(g)
        a,b=.002,INSIDE-.0035
        lo=.022
        hi=TOP-.0032
        for side in BOTH:
            u=side*(a+b)/2
            with g.at((u,FRONT,(hi+lo)/2)):
                draw(g,'door',[(-.0445,b-a-.002,hi-lo-.002,.002),
                               (-.043,b-a,hi-lo,.0015),(-.002,b-a,hi-lo,.002),
                               (0,b-a-.003,hi-lo-.002,.001)],3)
            # A skin of brushed stainless steel protects the bottom. The
            # rubber sweep compresses on the threshold independently.
            with g.at((u,FRONT,.183)):
                draw(g,'steel',[(0,1.17,.244,.03175),(.00127,1.169,.243,.0315)],8)
                for k in range(-3,4):
                    for j in BOTH:tamper(g,(.18*k,-.00127,j*.108),.0035)
            g.box('alum',(u,FRONT-.003,.037),(b-a-.008,.006,.029),.0008)
            g.box('rubber',(u,FRONT-.002,.0175),(b-a-.008,.004,.012),.001)
            for k in range(-2,3):tamper(g,(u+.244*k,FRONT-.006,.037),.0042)
            furniture(g,side)
        g.box('rubber',(0,FRONT+.005,1.282),(.006,.012,2.524))
        g.box('powder',(.001,FRONT-.002,1.291),(.044,.004,2.48),.001)
        g.box('rubber',(-.02,FRONT-.004,1.291),(.004,.002,2.479))
        for k in range(10):tamper(g,(.011,FRONT-.004,.129+k*.258),.0031)
    objects=g.flush('Plant access · paired hollow metal doors')
    # The source covers a complete leaf, including manufactured folds. Keep
    # its portrait proportions and vary the cut slightly between the pair.
    for obj in objects:
        if obj.type!='MESH' or obj.data.materials[0]!=g.mat['door']:continue
        mesh=obj.data
        uv=mesh.uv_layers.new(name='Door leaf')
        for face in mesh.polygons:
            side=1 if face.center.x>x else -1
            center=x+side*(a+b)/2
            axis=max(range(3),key=lambda k:abs(face.normal[k]))
            for idx in face.loop_indices:
                pos=mesh.vertices[mesh.loops[idx].vertex_index].co
                depth=pos.y-(9.15+FRONT)
                dx=pos.x-center if axis!=0 else depth
                dz=pos.z-.148-(hi+lo)*.5 if axis!=2 else depth
                px=.5+dx*.964*16/9/(hi-lo)+.012*side
                py=.5+dz*.964/(hi-lo)+.013*side
                uv.data[idx].uv=(px,py)

