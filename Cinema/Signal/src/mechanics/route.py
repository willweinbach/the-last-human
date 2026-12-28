"""A laboratory city model. The route lamp travels between real structures.

A resin canal, bridge trusses, street paint and different scale-model facades
give the single illuminated dispatch path something physical to respond to.
"""
import random
from shop import *

X_SPAN=1.68
Y_SPAN=1.31
CROSS=.31
ENTRY=2.432*X_SPAN
R=random.Random(717)
DETAIL=random.Random(4190)


def build_block(deck,x,y,w,d,h,ivory,windows,stones):
    add=deck.add
    body=R.choice(ivory)
    frame=R.choice((body,body,ivory[1],stones[0]))
    glass=R.choice(windows)
    story=.096
    floors=max(1,round(h/story))
    base=.047
    h=floors*story
    # A recessed glazing ribbon under the slab of each floor is visible all
    # the way around. Alternate templates keep the sky line irregular.
    style=R.randrange(6)
    stripped=style<=2 and floors>=3
    if stripped:
        add((x,y,base+h*.5),(w-.022,d-.022,h),glass,.004)
        for n in range(floors+1):
            z=base+n*story
            add((x,y,z),(w,d,.034 if style==1 else .052),body,.002)
        if style!=1:
            poles=max(3,int(w/.14))
            for side in (-1,1):
                for n in range(poles):
                    xx=x+(w-.039)*(n/(poles-1)-.5)
                    add((xx,y+side*(d*.5-.016),base+h*.5),(.029,.032,h),frame,.002)
                if d>.29:
                    add((x+side*(w*.5-.011),y,base+h*.5),(.022,.06,h),frame,.002)
    else:
        add((x,y,base+h*.5),(w,d,h),body,.006)
        if style>2 and floors>2:
            for side in (-1,1):
                for idx in range(1,floors,2 if style==4 else 1):
                    z=idx*story+base
                    add((x,y+side*d*.5,z),(w-.077,.003,.03),glass)
                    if style!=5:
                        add((x+side*w*.5,y,z),(.003,d-.078,.031),glass)
    z=base+h+.027
    add((x,y,z),(w+.014,d+.014,.026),frame,.002)
    add((x,y,z+.012),(w-.042,d-.042,.01),R.choice(stones),.002)
    if R.random()<.84:
        other=R.choice(stones)
        if style in (0,1,4):
            # Offset elevator core and a bank of air handlers.
            e=-1 if style==0 else 1
            add((x+w*.209*e,y+d*.142,z+.046),(w*.324,d*.376,.064),frame,.004)
            for j in range(3):
                add((x-w*.224*e,y+d*(j-1)*.228,z+.04),(w*.212,d*.152,.051),other,.002)
            add((x+w*.19*e,y-d*.239,z+.027),(w*.406,d*.174,.025),frame,.002)
        else:
            # Some of the lower buildings are stations and long sheds.
            for j in range(3):
                add((x+w*(j-1)*.231,y,z+.029),(w*.142,d*.75,.024),other,.006)
                add((x+w*(j-1)*.231,y,z+.043),(w*.097,d*.695,.007),glass,.002)
        if floors>9:
            add((x,y,z+.135),(.014,.014,.141),nickel)
    # Laser cut fins, access housings, gutters and ventilation caps.
    if floors>4:
        glassy=DETAIL.choice(windows)
        for factor in [-1,1]:
            add((x+factor*(w*.5-.012),y-d*.5-.002,base+h*.5),(.022,.023,h),body)
        for i in range(1,5):
            add((x,y+d*.5+.004,base+h*i/5),(.017+w,.011,.011),nickel)
        for i in range(3):
            add((x-w*.27+i*.042,y+d*.285,z+.044),(.033,.062,.048),glassy,.002)
        if floors>7:
            for j in range(1+DETAIL.randrange(3)):
                add((x+w*.26,y-.061-.04*j,z+.188),(.013,.012,.356-.043*j),nickel)
    if floors>2 and (style==3 or style==4):
        for i in range(max(2,int(w/.061))):
            xx=x-.5*w+.063*i+.027
            add((xx,y-.5*d-.006,base+h*.5),(.018,.016,h),frame)


def miniatures(deck,x,y,w,d):
    add=deck.add
    # Department vehicles along the curb, cast in three neutral tones.
    for p in range(3):
        if DETAIL.random()<.546:
            xx=x+(.2+.142*p)*DETAIL.choice([-1,1])
            yy=y-d*.5-.0768
            housing=DETAIL.choice([steel,porcelain,black,bronze])
            add((xx,yy,.022),(.089,.042,.03),housing,.008)
            add((xx-.008,yy,.04),(.048,.035,.012),graphite,.004)
            add((xx-.008,yy,.047),(.031,.031,.004),housing,.001)
            for sign in (-1,1):
                add((xx+.044,yy+.011*sign,.022),(.005,.008,.008),foil)
    for sign in (-1,1):
        for j in (-1,1):
            xx=x+sign*(w*.5-.032)
            yy=y+j*(d*.5-.039)
            add((xx,yy,.091),(.012,.012,.109),bronze)
            add((xx+.011*sign,yy,.142),(.039,.017,.011),nickel)
            add((xx+.027*sign,yy,.133),(.021,.016,.006),porcelain)
    if DETAIL.random()<.386:
        x1=x-w*.5+.022
        for k in range(4):
            y1=y+(-1.5+k)*.173
            add((x1,y1,.113),(.021,.021,.147),black)
            add((x1,y1,.162),(.068,.073,.082),bronze,.023)


def bridge(deck,y):
    add=deck.add
    x=X_SPAN*.5
    add((x,y,-.009),(X_SPAN+.08,CROSS,.024),graphite,.003)
    for side in (-1,1):
        yy=y+side*(CROSS*.5-.016)
        add((x,yy,.021),(X_SPAN,.038,.042),steel,.004)
        add((x,yy,.075),(X_SPAN-.12,.013,.009),nickel,.002)
        for n in range(15):
            add((.081+(X_SPAN-.162)*n/14.,yy,.056),(.009,.014,.042),nickel)
        add((x,y+side*(CROSS*.5-.063),.005),(X_SPAN,.006,.002),porcelain)
        add((x+side*.418,y,-.112),(.064,CROSS*.93,.161),graphite,.005)
    # A set of illuminated recessed bolts at each side.
    for i in range(2):
        for sign in (-1,1):
            add((.176+(X_SPAN-.352)*i,y+.143*sign,.061),(.063,.034,.109),black,.005)
            add((.176+(X_SPAN-.352)*i,y+.143*sign,.12),(.056,.029,.009),foil,.002)
    if abs(y-Y_SPAN)<.001:
        # Miniature suspension spans in milled aluminum.
        ropes=[]
        for sign in (-1,1):
            bank=y+sign*.151
            for pos in [.252,X_SPAN-.252]:
                add((pos,bank,.184),(.043,.043,.426),steel,.005)
                add((pos,bank,.412),(.058,.058,.034),foil,.005)
                add((pos,bank,-.045),(.092,.088,.124),graphite,.009)
            curve=[]
            for i in range(49):
                xx=.252+(X_SPAN-.504)*i/48
                z=.128+.276*(1.-2.*i/48)**2
                curve.append((xx,bank,z))
                if i%3==0:
                    add((xx,bank,.034+.5*z),(.006,.006,z-.064),nickel)
            ropes.extend([curve,[(.078,bank,.071),(.252,bank,.402)],[(X_SPAN-.078,bank,.071),(X_SPAN-.252,bank,.402)]])
        strands('Bridge cables',ropes,.0083,nickel)


def hospital(deck,ivory,windows,stoned):
    start_x=X_SPAN*2.
    start_y=Y_SPAN*2.
    x=start_x+X_SPAN*.5
    y=start_y+Y_SPAN*.5
    rear=y+.068
    add=deck.add
    stone=ivory[0]
    lights,on=diode('Casualty entrance',(1.,.093,.012),0.,(.413,.072,.021))
    pale,on_glow=diode('Entrance path',(.99,.53,.189),.015,(.12,.09,.052))
    for n in range(4):
        add((x,rear+.239,.077+.177*n),(1.141,.341,.12),stone,.012)
        add((x,rear+.239,.15+.177*n),(1.084,.317,.11),windows[1],.008)
    add((x,rear+.239,.756),(1.163,.355,.062),stone,.008)
    add((x,rear+.239,.79),(1.122,.31,.027),stoned[1],.004)
    for dx in (-.483,-.354,.354,.483):
        add((x+dx,rear+.087,.402),(.036,.053,.703),stone,.006)
    add((x+.211,rear+.213,.873),(.235,.166,.166),stone,.006)
    add((x+.422,rear+.246,.843),(.101,.122,.1),stoned[1],.003)
    # Heliport and ward entrance. A plus is the only mark on the whole set.
    add((x-.118,y-.135,.174),(.861,.482,.253),stone,.012)
    add((x-.118,y-.135,.077),(.82,.461,.123),windows[1],.004)
    add((x-.118,y-.135,.295),(.826,.449,.021),stoned[1],.002)
    add((x-.118,y-.381,.14),(.74,.028,.026),pale,.001)
    for n in range(4):
        add((x-.41+n*.159,y-.386,.108),(.014,.016,.119),steel)
    pad=(x-.116,y-.174,.348)
    drum('Landing pad',pad,.285,.082,stone,.012)
    ring('Pavement',(pad[0],pad[1],.395),.069,.27,.016,graphite,.004)
    ring('Pedestal light',(pad[0],pad[1],.404),.231,.247,.006,pale,.002)
    # Cut the diffuser as a single piece to keep the light even in the center.
    a,b=.0505,.164
    outline=[(-a,-b),(a,-b),(a,-a),(b,-a),(b,a),(a,a),
             (a,b),(-a,b),(-a,a),(-b,a),(-b,-a),(-a,-a)]
    vertices=[(xx,yy,z) for z in (-.0095,.0095) for xx,yy in outline]
    faces=[tuple(reversed(range(12))),tuple(range(12,24))]
    for i in range(12):
        j=(i+1)%12
        faces.append((i,j,j+12,i+12))
    lens=shape('Cross diffuser',lights,vertices,faces)
    instance(lens,'Hospital beacon',(pad[0],pad[1],.414),bevel=.003)
    for i in range(6):
        add((x-.442+.124*i,y-.367,.082),(.076,.034,.062),black,.003)
        add((x-.442+.124*i,y-.386,.084),(.056,.013,.042),windows[1],.002)
    for corner in [-1,1]:
        add((x+corner*.51,rear+.236,.831),(.029,.029,.086),graphite)
        add((x+corner*.51,rear+.236,.88),(.031,.031,.021),lights)
        for i in range(2):
            add((x+corner*.432,rear+.173+.082*i,.824),(.104,.061,.051),graphite,.003)
    return on,on_glow,pad


def district():
    city=Castings('Miniature district')
    add=city.add
    ivory=[finish('Warm etched resin',t,.18,.376,.108,coat=.11) for t in
           [(.651,.626,.582),(.391,.42,.44),(.197,.192,.174),(.493,.465,.424)]]
    windows=[finish('Scale glazing',t,.43,.203,.09,coat=.24) for t in
             [(.099,.106,.113),(.084,.098,.127),(.212,.246,.252)]]
    stones=[finish('Roof',t,.27,.439,.116) for t in [(.356,.322,.259),(.211,.202,.186),(.502,.468,.386)]]
    ground=finish('Model base',(.061,.065,.073),.27,.422,.119)
    paint=finish('Enamel road paint',(.548,.529,.452),.16,.329,.095)
    canal=finish('Tinted resin',(.019,.051,.073),.31,.293,.226,(6.,115.,13.),coat=.202)
    box('Model slab',(.2,2.2,-.453),(26.,20.,.52),black,.16)
    add((-6.01,2.2,-.089),(12.13,20.,.18),ground,.006)
    add((7.16,2.2,-.089),(11.111,20.,.18),ground,.006)
    add((X_SPAN*.5,2.2,-.139),(X_SPAN,20.,.058),canal)
    for x in [.123, X_SPAN-.127]:
        add((x,2.2,-.079),(.018,20.,.222),nickel,.004)
        add((x,2.2,-.111),(.138,20.,.236),graphite,.005)
    for i in range(-4,13):
        for flank in [-1,1]:
            xx=X_SPAN*.5+flank*.604
            yy=i*.568+.221
            add((xx,yy,-.016),(.058,.053,.163),graphite,.006)
            add((xx,yy,.072),(.055,.047,.015),foil,.004)
    for x,y,size in [(.525,.15,.82),(1.079,-.594,.53),(1.045,1.985,.621),(.642,3.45,.73)]:
        add((x,y,-.092),(.157*size,.581*size,.056),steel,.017)
        add((x,y+.144*size,-.042),(.112*size,.13*size,.051),porcelain,.014)
        for n in range(3):
            add((x,y-(n*0.083+.012)*size,-.047),(.117*size,.06*size,.036),bronze,.003)
    for j in range(-3,8):
        if j not in [-2,0,3,6]:
            bridge(city,j*Y_SPAN)
        for i in range(-6,7):
            x,y=(i+.5)*X_SPAN,(j+.5)*Y_SPAN
            w,d=X_SPAN-CROSS,Y_SPAN-CROSS
            if i==0:
                continue
            # Sidewalk, paving, fine lane paint and pedestrian crossings.
            curb,paving=R.choice(stones),R.choice(stones)
            if (i,j)==(2,2):
                # A dropped curb lets the front wheels reach the emergency
                # bay. Leave just enough pavement to either side for bollards.
                depth=.104
                add((x,y+depth*.5,.021),(w,d-depth,.04),curb,.009)
                add((x,y+depth*.5,.041),(w-.047,d-depth-.047,.009),paving,.004)
                for side in (-1,1):
                    a=ENTRY+side*.144
                    b=x+side*w*.5
                    add(((a+b)*.5,y-d*.5+.5*depth,.021),(abs(a-b),depth,.04),curb,.007)
                    add((a,y-d*.5+.031,.056),(.011,.011,.102),bronze,.002)
                    add((a,y-d*.5+.031,.108),(.013,.013,.014),foil,.003)
                    add((ENTRY+side*.108,2*Y_SPAN+.16,.003),(.012,.159,.002),paint)
                add((ENTRY,2*Y_SPAN+.238,.003),(.224,.012,.002),paint)
            else:
                add((x,y,.021),(w,d,.04),curb,.009)
                add((x,y,.041),(w-.047,d-.047,.009),paving,.004)
            for side in (-1,1):
                add((x+side*(w*.5+.049),y,.003),(.007,d-.103,.002),paint)
                add((x,y+side*(d*.5+.049),.003),(w-.096,.007,.002),paint)
            for p in range(8):
                add((x-.569+.162*p,y-Y_SPAN*.5,.003),(.087,.007,.002),paint)
                add((x-X_SPAN*.5,y-.369+.106*p,.003),(.007,.044,.002),paint)
            for p in range(6):
                add((x-.637,y-Y_SPAN*.5-.083+p*.033,.004),(.068,.013,.002),paint)
                add((x-X_SPAN*.5-.083+p*.033,y-.424,.004),(.013,.068,.002),paint)
            if (i,j)==(2,2):
                dest=hospital(city,ivory,windows,stones)
                continue
            miniatures(city,x,y,w,d)
            # Most glass towers sit behind the route, leaving its corridor visible.
            cx=R.choice([2,2,3])
            cy=R.choice([1,2,2,2])
            bw,bd=(w-.049)/cx,(d-.049)/cy
            for col in range(cx):
                for row in range(cy):
                    xx=x+bw*(col-(cx-1)/2)
                    yy=y+bd*(row-(cy-1)/2)
                    if R.random()<.125:
                        add((xx,yy,.057),(bw-.034,bd-.036,.024),graphite,.003)
                        for sign in [-1,1]:
                            add((xx+bw*.21*sign,yy,.11),(bw*.19,bd*.74,.071),R.choice(stones),.009)
                    else:
                        h=.19+R.random()**1.78*1.5
                        if -3<=i<=2 and ((i<0 and j<0) or (i>0 and j<=1)):
                            h=.098+R.random()*.191
                            if (i,j) in [(-2,-2),(-1,-1),(1,0),(2,1)] and row==cy-1:
                                h=.085
                            if (i,j)==(1,1):
                                h+=.19
                        if j>=2 and R.random()<.37:
                            h+=.64
                        build_block(city,xx,yy,bw*R.uniform(.658,.91),bd*R.uniform(.668,.89),h,ivory,windows,stones)
    city.make()
    return dest


def medic():
    # The 07 from the previous sequence, at the physical scale of a
    # die-cast toy. The front bumper points down the local X axis.
    chassis=empty('Rescue model')
    body=empty('Fleet 07',parent=chassis)
    body.scale=(.039,)*3
    exterior=finish('White appliance enamel',(.802,.787,.718),.12,.251,.063,coat=.17)
    scarlet=finish('Rescue red',(.64,.027,.006),.16,.243,coat=.13)
    navy=finish('Dark blue transfer',(.017,.03,.046),.15,.31)
    window=finish('Windshield',(.024,.031,.038),.26,.136,coat=.42)
    hot,b1=diode('Emergency lamp',(1.,.017,.004),.48,(.64,.012,.002))
    cold,b2=diode('Emergency lamp white',(.846,.97,1.),.3,(.573,.61,.637))
    low,_=diode('Headlamp',(1.,.933,.813),5.)
    truck=Castings('Rescue unit')
    add=truck.add
    add((-.04,0.,.485),(7.16,1.988,.288),soot,.06)
    add((-1.578,0.,1.756),(4.364,2.42,2.492),exterior,.066)
    add((2.137,0.,.982),(3.085,2.156,1.012),exterior,.098)
    add((1.45,0.,1.842),(1.69,2.019,.884),window,.053)
    add((1.398,0.,2.264),(1.736,2.123,.153),exterior,.041)
    add((3.693,0.,.602),(.177,2.26,.257),steel,.04)
    add((3.632,0.,1.043),(.119,1.112,.64),black,.009)
    for i in range(3):
        add((3.714,0.,.802+.208*i),(.043,1.126,.07),nickel)
    add((.616,0.,2.598),(.062,2.221,.362),navy)
    for side in [-1,1]:
        add((2.145,side*1.059,1.279),(2.981,.059,.241),scarlet,.014)
        add((-1.578,side*1.21,1.607),(4.364,.023,.626),scarlet)
        add((-1.578,side*1.21,1.188),(4.364,.023,.139),navy)
        add((3.645,.825*side,1.092),(.16,.378,.263),low,.017)
        add((2.07,1.114*side,1.92),(.204,.257,.346),black,.021)
        add((2.247,side*1.014,1.824),(.115,.097,.83),exterior,.016)
        for n in range(5):
            add((-3.399+n*.906,side*1.205,2.857),(.294,.076,.173),hot if n%2==0 else cold,.031)
        for n in range(2):
            add((.644,side*(.329+.514*n),2.879),(.154,.361,.244),hot if n else cold,.019)
            add((-3.569+n*3.99,side*.927,3.055),(.321,.476,.1),hot,.011)
        for xx in [-2.381,2.766]:
            drum('Tire',(xx,side*1.065,.45),.45,.329,rubber,.046,ALONG_Y,body,24)
            drum('Hub',(xx,side*1.202,.45),.274,.114,nickel,.026,ALONG_Y,body,20)
            drum('Hub face',(xx,side*1.268,.45),.13,.019,black,.002,ALONG_Y,body,16)
    add((-1.51,0.,3.015),(.591,1.818,.034),scarlet)
    add((-1.51,0.,3.016),(1.818,.591,.033),scarlet)
    add((1.887,0.,2.399),(.213,1.66,.071),black,.009)
    for i in range(5):
        add((1.887,-.684+i*.342,2.496),(.232,.257,.118),cold if i%2 else hot,.028)
    truck.make(body)
    spill=light('Rescue spill',(.029,-.003,.167),(.032,0.,.084),(1.,.032,.016),.41,.192,parent=chassis)
    return chassis,b1,b2,spill


def trace():
    points=[(-2*X_SPAN,-Y_SPAN),(-X_SPAN,-Y_SPAN),
            (-X_SPAN,0.),(0.,0.),(0.,Y_SPAN),(2.*X_SPAN,Y_SPAN),
            (2.*X_SPAN,2.*Y_SPAN),(ENTRY,2.*Y_SPAN),
            (ENTRY,2.*Y_SPAN+.089)]
    path=[Vector((*x,.0075)) for x in points]
    # Route corners are machined curves. The light is inside the groove.
    corners=[path[0]]
    for j in range(1,len(path)-1):
        q=path[j]
        radius=.242 if j<len(path)-2 else .084
        p1=q+(path[j-1]-q).normalized()*radius
        p2=q+(path[j+1]-q).normalized()*radius
        for k in range(11):
            t=k/10.
            corners.append((1.-t)**2*p1+2.*t*(1.-t)*q+t*t*p2)
    corners.append(path[-1])
    cum=[0.]
    for a,b in zip(corners,corners[1:]):
        cum.append(cum[-1]+(b-a).length)
    def point(t):
        progress=cum[-1]*saturate(t)
        for i,limit in enumerate(cum[1:]):
            if progress<=limit:
                return corners[i].lerp(corners[i+1],(progress-cum[i])/(limit-cum[i]))
        return corners[-1]
    line,glow=diode('Dispatch route',(1.,.248,.018),7.,(.074,.049,.031))
    clear=line.node_tree.nodes['Principled BSDF']
    clear.inputs['Roughness'].default_value=.341
    clear.inputs['Coat Weight'].default_value=.106
    # A drive signal moves along a real, continuous rounded strip set into
    # the street. Topology stays fixed for the whole shutter interval.
    n=512
    sides=10
    v=[]; f=[]; u=[]
    for i in range(n+1):
        q=i/n
        p=point(q)
        lateral=(point(q+.0001)-point(q-.0001)).normalized().cross(Vector(Z))
        for j in range(sides):
            v.append(p+lateral*(.034*cos(tau*j/sides))+Vector((0.,0.,.004*sin(tau*j/sides))))
            u.append(q)
            if i:
                a=(i-1)*sides+j
                b=(i-1)*sides+(j+1)%sides
                f.append((a,b,b+sides,a+sides))
    data=shape('Recessed guide',line,v,f,True)
    field=data.attributes.new('distance','FLOAT','POINT')
    field.data.foreach_set('value',u)
    instance(data,'Amber acrylic guide')
    nodes=line.node_tree.nodes
    link=line.node_tree.links.new
    coordinate=nodes.new('ShaderNodeAttribute')
    coordinate.attribute_name='distance'
    lamp=nodes.new('ShaderNodeValue').outputs[0]
    step=nodes.new('ShaderNodeMath')
    step.operation='LESS_THAN'
    link(coordinate.outputs['Fac'],step.inputs[0])
    link(lamp,step.inputs[1])
    energy=nodes.new('ShaderNodeMath')
    energy.operation='MULTIPLY'
    link(step.outputs[0],energy.inputs[0])
    link(energy.outputs[0],glow)
    return lamp,energy.inputs[1],point


def stage(scene):
    scene.view_settings.exposure=-.63
    scene.render.motion_blur_shutter*=.348
    on,on_glow,pad=district()
    route,glow,pos=trace()
    runner,red,white,flash=medic()
    light('Long ceiling banks',(-4.6,5.19,4.81),(0.,0.,0.),(1.,.608,.287),714.,3.4,.696,-21.)
    light('Lab windows',(-5.6,-1.78,4.17),(-.5,.56,.31),(.46,.696,1.),126.,1.,4.3,14.)
    light('Operating room',(5.547,4.98,2.41),(4.,2.7,.26),WARM,164.,.591,1.971,-21.)
    light('Overhead',(.2,-.58,8.31),(.1,.4,0.),(.528,.728,1.),161.,3.96,2.87,11.)
    light('River bounce',(1.302,4.37,4.32),(.82,.31,0.),(.443,.652,1.),118.,.415,3.74,-26.)
    sweep=light('Work light',(-6.,-3.73,2.51),(.92,.87,0.),(1.,.708,.359),86.,.522,2.11,36.)
    for frame in range(0,66):
        t=(frame-1)/63.
        # Decelerate smoothly into the apron over the last quarter second.
        brake=saturate((t/.91-.855)/.145)
        drive=saturate(t/.91)+.145*brake**2*(1.-brake)
        run=ease(-.026,.91,t)*.44+.56*drive
        progress=saturate(run)
        p=pos(progress)
        arrive=ease(.829,.902,t)
        key_value(route,max(.001,progress-.0081),frame)
        reach=mix(.0133,.0041,ease(.957,1.,progress))
        front=pos(progress+reach)-pos(progress-reach)
        key(runner,'rotation_euler',(0.,0.,atan2(front.y,front.x)),frame)
        key(runner,'location',p,frame)
        light_bar=.5+.5*cos(tau*6.35*t)
        key_value(red,.61+16.1*light_bar**2,frame)
        key_value(white,.11+7.6*(1.-light_bar)**2,frame)
        key(flash.data,'energy',.064+.361*light_bar**2,frame)
        key_value(glow,4.74+.24*sin(61*t),frame)
        key_value(on,.053+4.8*arrive,frame)
        key_value(on_glow,.018+3.7*arrive,frame)
        key(sweep,'location',(-6.37+10.1*t,-3.69,2.9),frame)
        # Pull up from the street, follow the diagonal across the river and
        # settle in line with the emergency entrance as its lamps come on.
        s=t*.40+ease(-.14,1.063,t)*.60
        descend=ease(.515,1.032,t)
        # Give the landing pad room above the ambulance before the lights
        # come up, then let the truck drift to the lower third as it parks.
        lead=.31*ease(.54,.855,t)-.21*ease(.871,1.096,t)
        at=Vector((mix(-2.824,3.36,s)+.611*descend,
                   mix(-1.374,2.688,s)+.179*descend+lead,
                   mix(.107,.172,s)+.052*descend))
        az=radians(11.-23.*s)
        el=radians(46.+9.*s+6.5*descend)
        dist=7.72+5.58*s-5.19*descend
        eye=at+Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))*dist
        focus=(p+Vector((0.,0.,.093))).lerp(Vector(pad),.675*ease(.803,.97,t))
        aim(eye,at,77.-7.*s+10.*descend,.405+.069*s,frame,focus,tilt=-2.2+2.2*s,ratio=1.14)

