"""Profile studies of the repair kit. Axis origin is the ground below each item."""
from .forming import *
from .surfaces import WHITE,instrument

def cone(g):
    # 28 in overall, with 4 in and 6 in collars and a 13½ in square foot.
    # The square is clipped at all four corners then rolls over onto a lower skirt.
    foot=[]
    for z,w,chamfer in ((.0,.165,.022),(.004,.17145,.021),(.019,.17145,.021),
                        (.031,.164,.022),(.037,.161,.024)):
        outline=[(w,w-chamfer),(w-chamfer,w),(-w+chamfer,w),(-w,w-chamfer),
                 (-w,-w+chamfer),(-w+chamfer,-w),(w-chamfer,-w),(w,-w+chamfer)]
        foot.append([(a,b,z) for a,b in outline])
    loft(g,'rubber',foot)
    with g.at(O,rot=(-pi/2,0,0)):
        turn(g,'boot',[(.036,.161),(.043,.161),(.05,.156),(.054,.152)],48)
        radius=lambda z:.154-.182*z
        # Hollow shell with a flared bond line above the foot, a hand groove
        # near the tip and a returned wall inside the opening.
        turn(g,'safety',[(.053,.155),(.058,.153),(.065,.147),(.072,.143),
                         (.084,radius(.084)),(.617,radius(.617)),(.631,.0378),(.643,.034),
                         (.661,.031),(.669,.032),(.676,.036),(.692,.035),(.706,.032),
                         (.7108,.03),(.7112,.027),(.7106,.025),(.704,.023),(.681,.023),
                         (.66,.022),(.629,.032),(.601,.037),(.098,.126),(.052,.138),(.053,.155)],48,False)
        for lo,h in ((.229,.1016),(.409,.1524)):
            hi=lo+h
            turn(g,'gateArm',[(lo,radius(lo)-.0003),(lo+.0006,radius(lo)+.0011),
                              (hi-.001,radius(hi)+.0011),(hi,radius(hi)-.0003)],48,False)
        for j in BOTH:
            for k in BOTH:
                with g.at((.127*j,-.036,.127*k)):
                    turn(g,'black',[(0,.014),(.002,.013)],14)
                    turn(g,'rubber',[(.002,.01),(.003,.009)],14)

def canvas(g,mat,sections):
    # UVs follow the actual fabric around the body and over the shoulder.
    w=len(sections[0])
    h=len(sections)
    assert min(w,h)>1
    vertices=[tuple(g.pt(p)) for row in sections for p in row]
    faces=[(j*w+i,j*w+i+1,(j+1)*w+i+1,(j+1)*w+i) for j in range(h-1) for i in range(w-1)]
    o=stage.mesh('Crew bag · stitched piece',vertices,faces,g.mat[mat],smooth=True)
    layer=o.data.uv_layers.new(name='Panel cut')
    # CaseWeave is portrait. Measure the piece over its actual curved face
    # and cut the cloth along the same grain on straps, pockets and gussets.
    xyz=np.array(vertices).reshape(h,w,3)
    u=np.insert(np.cumsum(np.mean(np.linalg.norm(np.diff(xyz,axis=1),axis=2),axis=0)),0,0.)
    v=np.insert(np.cumsum(np.mean(np.linalg.norm(np.diff(xyz,axis=0),axis=2),axis=1)),0,0.)
    su=max(.248,u[-1],v[-1]*9/16)
    sv=su*16/9
    cu=(1-u[-1]/su)*.5
    cv=(1-v[-1]/sv)*.5
    for loop in o.data.loops:
        y,x=divmod(loop.vertex_index,w)
        layer.data[loop.index].uv=(cu+u[x]/su,cv+v[y]/sv)

def pouch(g,side):
    # The opening leans inwards. The pleated pocket face swells under load.
    height=.117+.008*side
    with g.at((side*.073,-.083,.064)):
        surface=[]
        for j in range(12):
            t=j/11
            row=[]
            for i in range(13):
                u=i/12
                x=(u-.5)*(.059+.008*t)
                y=-.007-.032*sin(u*pi)**.39*(.59+.58*t)-.003*sin(u*4*pi+.91*t)
                z=t*height+.004*sin(u*pi)*sin(3.2*t+side)
                row.append((x,y,z))
            surface.append(row)
        canvas(g,'toolCanvas',surface)
        g.wire('piping',.0026,surface[-1],1)
        g.wire('rubber',.002,surface[0],1)
        for i in (0,-1):g.wire('piping',.0019,[r[i] for r in surface],1)
        for y in (-.009,-.016):
            g.wire('piping',.0014,[(-.033,y,height),(-.023,y-.015,height+.001),
                                   (.023,y-.016,height+.001),(.033,y,height)])
        # A folded gusset continues around the shallow pocket bottom.
        canvas(g,'toolCanvas',[[(x,-.003,z) for x,y,z in surface[0]],surface[0]])

def bag(g):
    if 'toolCanvas' not in g.mat:g.mat['toolCanvas']=instrument('Weathered canvas',g.mat['seat'],'caseWeave',.68)
    with g.at(O,rot=(-pi/2,0,0)):
        draw(g,'rubber',[(.0,.254,.155,.032),(.004,.268,.166,.028),(.015,.276,.17,.031),
                         (.048,.279,.178,.037),(.056,.276,.175,.036),(.063,.262,.164,.031)])
        for i in (-1,0,1):
            with g.at((i*.078,0,0)):
                draw(g,'boot',[(.004,.018,.162,.007),(.018,.028,.168,.011),(.043,.023,.169,.009)])
        draw(g,'seat',[(.053,.261,.157,.029),(.141,.269,.159,.033),(.213,.275,.158,.036),
                       (.251,.266,.151,.038),(.276,.244,.145,.041),(.294,.232,.124,.042)])
        draw(g,'dry_black',[(.284,.239,.131,.038),(.293,.235,.125,.034),(.298,.228,.121,.04)])
    for side in BOTH:
        with g.at(O,0 if side<0 else pi):
            top=[]
            for j in range(10):
                t=j/9
                row=[]
                for i in range(25):
                    u=i/24
                    pinch=abs(2*u-1)**4
                    x=(u-.5)*(.241-.026*t**6)
                    y=-.083+.014*pinch+.016*t**5-.005*sin(3*t+7*u)*sin(pi*u)
                    y-=.003*cos(19*u+.32)*sin(pi*t)
                    z=.057+.224*t+.005*sin(4*u+1.19)*t*t
                    row.append((x,y,z))
                top.append(row)
            canvas(g,'toolCanvas',top)
            for i in (0,-1):g.wire('piping',.003,[row[i] for row in top],1)
            g.wire('dry_rubber',.0035,top[-1],1)
            for j in (-1,0,1):pouch(g,j)
            for j in BOTH:
                x=.103*j
                # Woven carry straps, sewn in with a narrow bright welt.
                path=[(x,-.112,.063),(x,-.113,.167),(x,-.098,.214),(x,-.083,.269),
                      (.089*j,-.046,.318),(.057*j,-.012,.337)]
                strip=[]
                for i,p in enumerate(path):
                    v=Vector(p)
                    strip.append([tuple(v+Vector((.009*k,0,.0007*j*k))) for k in (-1,0,1)])
                canvas(g,'toolCanvas',strip)
                for k in (0,-1):g.wire('piping',.0016,[row[k] for row in strip],1)
                tamper(g,(x,-.115,.092),.0047,j*.68)
                with g.at((x,-.102,.231)):
                    g.wire('steel',.0021,[(-.011,0,-.012),(-.011,0,.011),(.011,0,.011),
                                          (.011,0,-.012),(-.011,0,-.012)],1)
                    g.round('iron',(-.011,0,0),(.011,0,0),.0025,8)
    g.round('rubber',(-.069,0,.336),(.069,0,.336),.019,16)
    for i in range(16):
        x=(i-7.5)*.007
        g.round('black',(x-.0009,0,.336),(x+.0009,0,.336),.0198,14)
    for x in (-.067,.067):
        g.round('dry_black',(x-.005,0,.336),(x+.005,0,.336),.021,14)


def trouble_light(g):
    with g.at(O,rot=(-pi/2,0,0)):
        # Slide-on battery heel and a tongue held between spring catches.
        draw(g,'rubber',[(0,.242,.16,.03),(.003,.264,.179,.036),(.036,.266,.176,.036),(.049,.254,.17,.028)])
        draw(g,'tripTrim',[(.047,.249,.168,.026),(.061,.244,.166,.027),(.078,.233,.16,.024),(.088,.197,.123,.021)])
        draw(g,'graphite',[(.085,.19,.113,.024),(.098,.207,.128,.019),(.117,.206,.13,.019),(.128,.196,.118,.018)])
    for sign in BOTH:
        with g.at((sign*.128,0,.136),sign*pi/2):
            draw(g,'grit',[(-.024,.107,.187,.03),(.003,.088,.191,.031),(.019,.064,.181,.028)])
            with g.at((0,0,.068)):
                draw(g,'black',[(.002,.079,.168,.037),(.021,.075,.174,.036),(.027,.061,.173,.03)])
            with g.at((0,.018,.111)):
                turn(g,'rubber',[(0,.039),(.039,.041),(.054,.037)],24)
                turn(g,'zinc',[(.054,.027),(.059,.024)],20)
                turn(g,'iron',[(.059,.012),(.065,.012)],6)
        g.box('black',(sign*.1,-.056,.069),(.044,.017,.043),.007)
        for j in range(3):g.box('rubber',(sign*.099,-.069,.058+j*.009),(.028,.011,.003),.001)
    with g.at((0,0,.244),rot=(-.257,0,0)):
        draw(g,'graphite',[(-.068,.177,.156,.023),(-.054,.201,.176,.031),
                           (-.021,.24,.218,.037),(.024,.242,.222,.037)])
        for j in range(9):
            x=(j-4)*.02
            with g.at((x,0,0)):
                draw(g,'grit',[(-.092,.008,.093,.003),(-.084,.012,.119,.005),(-.051,.014,.146,.005)],3)
        draw(g,'safety',[(.024,.244,.221,.036),(.041,.241,.217,.035),(.061,.234,.211,.031),(.067,.216,.198,.029)])
        draw(g,'dry_black',[(.067,.213,.195,.029),(.071,.211,.192,.027)])
        with g.at((0,-.071,0)):gasket(g,'rubber',.207,.187,.026,.012,.015)
        draw(g,'milk',[(.071,.186,.165,.017),(.08,.183,.161,.017),(.085,.179,.156,.016)])
        for j in BOTH:
            for i in BOTH:tamper(g,(.091*j,-.083,.078*i),.0048,i*j*.64)
        g.lamp('Portable service light',(0,-.099,0),(0,-1.71,.003),WHITE,7.9,.177,.146,2.1)
    cord(g,'black',.011,[(-.131,.043,.118),(-.151,.067,.18),(-.151,.087,.342),
              (-.138,.083,.391),(-.096,.08,.406),(.096,.08,.406),(.138,.083,.391),
              (.151,.087,.342),(.151,.067,.18),(.131,.043,.118)])
    g.round('rubber',(-.07,.08,.411),(.07,.08,.411),.017,16)

def connector(g,plug):
    # The mating faces and blade clearances are visible on the disconnected lead.
    turn(g,'boot',[(0,.0085),(.014,.0115),(.03,.013),(.044,.018),(.047,.02),(.082,.02),
                   (.088,.022),(.092,.021),(.095,.018)],20)
    for j in range(4):
        with g.at((0,-.007*j,0)):
            turn(g,'rubber',[(.008,.013),(.01,.013),(.011,.011)],16)
    for i,j in circle(10):
        g.round('rubber',(.019*i,-.052,.019*j),(.019*i,-.08,.019*j),.00182,6)
    turn(g,'dry_black',[(.094,.018),(.096,.017)],24)
    for j in BOTH:
        p=.00635*j
        if plug:
            g.box('brass',(p,-.103,.002),(.0017,.0165,.0066),.00046)
            g.round('iron',(p-.00094,-.107,.002),(p+.00094,-.107,.002),.0012,8)
        else:
            g.box('rubber',(p,-.0967,.002),(.0025,.002,.0072),.0004)
        tamper(g,(.012*j,-.096,.006),.0018,.273*j)
    if plug:
        g.round('brass',(0,-.094,-.009),(0,-.114,-.009),.0024,12)
        g.round('brass',(0,-.114,-.009),(0,-.116,-.009),.0024,12,.0013)
    else:g.round('black',(0,-.096,-.009),(0,-.098,-.009),.0029,10)

def coil(g):
    path=[(.571,-.135,.022),(.482,-.151,.011),(.434,-.179,.0078),(.369,-.197,.0077),(.312,-.178,.0078)]
    for i in range(385):
        t=i*2*pi/48
        r=.217+.017*cos(.142*t)+.009*sin(3.07*t)
        path.append((r*cos(t),.831*r*sin(t),.00767+i/48*.0153))
    path.extend([(.212,.106,.117),(.257,.162,.093),(.312,.193,.058),(.356,.192,.024),(.411,.173,.022)])
    cord(g,'hose',.0073,path,2)
    with g.at(path[0],pi/2+.137):connector(g,True)
    with g.at(path[-1],pi/2-.311):connector(g,False)

def build(g):
    with g.at((-8.018,-14.607,-.001),-.125):cone(g)
    with g.at((-10.39,-14.027,-.001),.092):cone(g)
    with g.at((-8.52,-13.831,-.001),-.471):bag(g)
    with g.at((-9.011,-14.231,-.001),.163):coil(g)
    with g.at((-9.694,-13.385,-.001),.789):trouble_light(g)
    g.flush('Maintenance · apron kit')
