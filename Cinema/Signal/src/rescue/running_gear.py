"""Load-bearing tire, independent brake and a pierced eight-lug road wheel."""
from formed import *
RADIUS=.444
RIDE=.432

def carcass(g,x=0.,back=False):
    # The sidewalls roll through a shoulder into the tread bed.
    profile=[(-.101,.211),(-.124,.231),(-.124,.248),(-.128,.276),(-.136,.305),(-.138,.336),
             (-.134,.377),(-.128,.411),(-.116,.425),(-.109,.43),(-.089,.434),
             (-.05,.435),(.047,.435),(.091,.434),(.106,.431),(.117,.426),(.126,.415),
             (.131,.396),(.135,.378),(.138,.346),(.138,.31),(.133,.282),(.127,.255),
             (.129,.243),(.132,.237),(.126,.225),(.118,.219),(.084,.21)]
    lathe(g,'tyrewall',[(x+u,r) for u,r in profile],72 if back else 148,True)
    if back:return
    for r0,offset,v in ((.238,.132,.003),(.247,.13,.0023),(.281,.133,.0017),(.287,.134,.001),
                        (.368,.137,.0017),(.382,.135,.0021),(.398,.132,.0031),(.414,.126,.0027)):
        lathe(g,'wet-tread',[(offset-.004,r0+v*1.76),(offset+.0009,r0+v),
                                (offset+.0016,r0),(offset+.0008,r0-v),(offset-.004,r0-v*2.)],144)
    for k in range(78):
        a=math.tau*k/78
        for j,(left,right) in enumerate(((-.118,-.071),(-.067,-.02),(-.016,.016),(.02,.067),(.071,.118))):
            # Interlocked, chamfered lugs with a shallow sipe across each one.
            p=a+(.022 if j%2 else 0.)
            twist=.015 if j<2 else -.015 if j>2 else (-.007 if k%2 else .007)
            span=.071-(.004 if k%3==0 else .0)
            polygon=[(left+.004,p),(right-.008,p+twist),(right,p+twist+.012),
                     (right,p+twist+span-.004),(right-.004,p+twist+span),
                     (left+.008,p+span),(left,p+span-.009),(left,p+.008)]
            center=(left+right)*.5;theta=p+(.5*span+.5*twist)
            rings=[]
            for r,inset in ((.429,0.),(.438,0.),(.443,.043),(.444,.115)):
                row=[]
                for u,f in polygon:
                    xx=mix(u,center,inset)
                    t=mix(f,theta,inset)
                    rr=r-.014*clamp((abs(xx)-.086)/.033)**2
                    row.append((xx,rr*cos(t),rr*sin(t)))
                rings.append(row)
            loft(g,'wet-tread',rings,True,flip=True)
            g.glasspane('tread',rings[-1])
            if j in (0,4):
                u=.101*(-1. if j==0 else 1.)
                g.wire('tyrewall',.00086,[(x,(.4441-.014*clamp((abs(x)-.086)/.033)**2)*cos(t),
                                               (.4441-.014*clamp((abs(x)-.086)/.033)**2)*sin(t))
                                            for x,t in [(u*.776,theta+.008),(u*.962,theta-.003),(u*1.137,theta+.008)]])
        # Mold ribs between the contact surface and the sidewall.
        for j in range(3):
            t=a+j*.023
            g.wire('tyreletter',.00085,[(.127,.413*cos(t),.413*sin(t)),
                                           (.133,.394*cos(t+.004),.394*sin(t+.004)),
                                           (.136,.386*cos(t+.014),.386*sin(t+.014))])
    for k in range(16):
        a=math.tau*k/16
        if k%2:
            for j in range(7):
                t=a+j*.009
                g.wire('tyreletter',.00062,[(.139,.302*cos(t),.302*sin(t)),
                                               (.139,.355*cos(t+.043),.355*sin(t+.043))])
        else:
            p=[(.136,r*cos(a+t),r*sin(a+t)) for r,t in ((.375,.0),(.365,.02),(.365,-.02))]
            g.glasspane('tyreletter',p)


def sidewall_letters(g):
    for word,mid,size in [('RADIAL',pi*.5,.028),('245/80 R19.5',-pi*.5,.022),
                          ('LOAD G',.0,.015),('TUBELESS',pi,.017)]:
        step=size*.785/.325
        for j,ch in enumerate(word):
            if ch==' ':continue
            a=mid-step*(j+.5-len(word)*.5)
            g.tag(ch,'tyreletter',(.1385,.328*cos(a),.328*sin(a)),
                  size*(.672 if ch!='.' else .18),size if ch!='.' else size*.18,
                  (1.,0.,0.),(0.,cos(a),sin(a)),font='Arial Black',depth=.00071)

def spokes(g,rear):
    """A continuous pressed steel flange, with actual through holes and rolled edges."""
    offset=-.038 if rear else 0.
    profile=[(.053,.137),(.066,.139),(.113,.138),(.121,.132),(.134,.112),(.142,.092),
             (.15,.081),(.161,.074),(.176,.074),(.186,.079),(.194,.094),(.199,.117),
             (.202,.133),(.207,.136),(.212,.134)]
    def xat(r):
        for a,b in zip(profile,profile[1:]):
            if a[0]<=r<=b[0]:return offset+mix(a[1],b[1],(r-a[0])/(b[0]-a[0]))
        return offset+profile[-1][1]
    def coord(x,r,theta):return (x,r*cos(theta),r*sin(theta))
    center=.166
    height=.0225
    width=.026
    radii=[r for r,x in profile if abs(r-center)>height]
    radii=sorted(radii+[center-height*cos(pi*i/19) for i in range(20)])
    arc=math.tau/8
    for i in range(8):
        a=arc*i
        row=[]
        for r in radii:
            d=clamp(1-((r-center)/height)**2)
            gap=math.asin(width*sqrt(d)/r)
            row.append([coord(xat(r),r,a+gap+(arc-2*gap)*n/16) for n in range(17)])
        loft(g,'satin',row)
        edge=[]
        for k in range(40):
            th=math.tau*k/40
            ring=[]
            for w,bump in ((.003,.0004),(.0014,.0016),(.00012,.0014),(-.0008,-.0014),(-.001,-.0074)):
                r=center+(height+w)*cos(th)
                theta=math.asin(((width+w)*sin(th))/r)
                ring.append(coord(xat(r)+bump,r,a+theta))
            edge.append(ring)
        loft(g,'chrome',edge,False,True,flip=True)
        theta=a+arc*.5
        y,z=.093*cos(theta),.093*sin(theta)
        # Recessed seats, zinc washers, flats, chamfers and a cap.
        x=.138+offset
        for name,u,v,r,r2,n in [
              ('plate',-.004,.001,.023,.022,24),('satin',0.,.0045,.0201,.0194,24),
              ('chrome',.0044,.006,.0191,.0171,24),('alloy',.0058,.0232,.0168,.0163,6),
              ('chrome',.0231,.0255,.0161,.0134,6),('plate',.0253,.0268,.0129,.0128,14),
              ('satin',.0266,.0291,.0114,.0104,16)]:
            g.round(name,(x+u,y,z),(x+v,y,z),r,n,r2)

def brake(g):
    lathe(g,'rotor',[(-.029,.051),(-.049,.16),(-.034,.177),(.031,.178),(.041,.172),(.041,.061)],72,True)
    for r in (.145,.148,.156,.164,.171):
        lathe(g,'plate',[(.041,r+.0006),(.042,r),(.041,r-.0006)],64)
    for j in range(24):
        a=math.tau*j/24
        y,z=.148*cos(a),.148*sin(a)
        g.round('iron',(.039,y,z),(.044,y,z),.0033,6)
    g.box('bronze',(.043,.14,.049),(.033,.06,.116),.011)
    g.box('plate',(.057,.143,.049),(.01,.031,.102),.004)
    for z in (.018,.076):
        g.round('alloy',(.05,.144,z),(.066,.144,z),.0076,6)


def wheel(g,rear,lettering):
    carcass(g)
    if rear:carcass(g,-.285,True)
    lathe(g,'plate',[(-.144,.224),(-.133,.215),(-.111,.203),(-.102,.192),
                         (.119,.192),(.128,.201),(.131,.215),(.13,.223)],104,True)
    lathe(g,'chrome',[(.109,.222),(.13,.226),(.136,.231),(.146,.234),
                         (.153,.232),(.154,.229),(.151,.222),(.144,.217),
                         (.127,.212),(.121,.206),(.121,.194)],144)
    lathe(g,'steel',[(.126,.213),(.136,.212),(.14,.21),(.137,.209),(.129,.206)],112)
    lathe(g,'prism',[(.138,.216),(.141,.217),(.144,.216),(.141,.215)],112)
    spokes(g,rear)
    offset=-.038 if rear else 0.
    lathe(g,'plate',[(.054,.065),(.13+offset,.069),(.141+offset,.065),(.143+offset,.061)],72)
    lathe(g,'chrome',[(u+offset,r) for u,r in [(.14,.059),(.143,.063),(.153,.062),
                    (.154,.059),(.17,.057),(.179,.054),(.185,.041),(.187,.026),(.187,.012)]],96)
    g.round('plate',(.182+offset,0.,0.),(.188+offset,0.,0.),.035,36)
    g.round('satin',(.184+offset,0.,0.),(.189+offset,0.,0.),.029,32,.0277)
    for j in range(6):
        a=j*pi/3
        y,z=.048*cos(a),.048*sin(a)
        g.round('steel',(.171+offset,y,z),(.183+offset,y,z),.0052,7)
    g.round('gasket',(.135,.177,.113),(.165,.188,.119),.0056,12)
    g.round('brass',(.164,.187,.118),(.17,.19,.121),.0043,8)
    g.round('polymer',(.168,.189,.12),(.178,.194,.123),.0049,9)
    for a in (-1.356,-1.177,2.612):
        g.box('zinc',(.151,.224*cos(a),.224*sin(a)),(.012,.014,.027),.002,rot=(a,.0,.0))
    if lettering:sidewall_letters(g)


def load_patch(road,hub,parts):
    """Deflect the rotating rubber near a fixed contact patch in axle space."""
    lat=bpy.data.lattices.new('Carcass compliance')
    lat.points_u=2;lat.points_v=2;lat.points_w=45
    lat.interpolation_type_u='KEY_LINEAR';lat.interpolation_type_v='KEY_LINEAR'
    lat.interpolation_type_w='KEY_BSPLINE'
    cage=stage.object3('Contact deformation',lat,hub.location,road)
    cage.display_type='WIRE'
    extent=[max(q.co[k] for q in lat.points)-min(q.co[k] for q in lat.points) for k in range(3)]
    cage.scale=tuple(length/u for length,u in zip((.95,.98,.916),extent))
    for p in lat.points:
        a=p.co.z*cage.scale.z+RIDE
        p.co_deform.x=p.co.x*(1.+.079*exp(-((a-.062)/.057)**2))
        p.co_deform.z=p.co.z+.793*max(0.,-.005-a)/cage.scale.z
    for ob in parts:
        if ob.type not in ('MESH','CURVE'):continue
        if not any(key in ob.name for key in ('tyre','wet-tread','tread')):continue
        mod=ob.modifiers.new('Loaded rubber','LATTICE')
        mod.object=cage

