"""Cars sharing the ambulance's run. Front faces -Y. Distance is in meters."""
from unit import *
from rescue_vehicle import shell,halfcircle

def sedan(g,kind,paint,lit,ring):
    # Individual stamped shell by axle, pillar rake, waist and roof heights.
    tall=kind in ('utility','wagon')
    van=kind=='panel'
    front=-2.195 if not tall else -2.395
    rear=2.171 if kind in ('sedan','coupe') else 2.322
    if van:front=-2.531;rear=2.372
    width=.87 if kind=='coupe' else .936 if tall or van else .902
    R=.357 if not van else .39
    axle1=front+.832;axle2=rear-.803
    waist=1.089 if van or tall else .964
    crown={'utility':1.741,'wagon':1.634,'panel':2.132,'coupe':1.318,'sedan':1.464}[kind]
    bumper=.242 if tall else .189
    arch=R+.036
    def section(y):
        fx=clamp(1-(y-front)/.913);rx=clamp(1-(rear-y)/.697)
        w=width-.111*fx**2-.05*rx**2
        base=bumper
        near=min(abs(y-axle1),abs(y-axle2))
        if near<arch+.0001:base=R+sqrt(max(0.,arch**2-near**2))
        shoulder=waist-.134*fx**2+.083*rx-.023*rx**6
        hood=waist+.022-.109*fx-.057*fx**6+.053*rx
        side=[(-w+.047,y,base),(-w,y,base+.038),(-w-.013,y,shoulder-.117),(-w,y,shoulder-.052),(-w+.047,y,shoulder-.013),(-w+.123,y,hood-.027),(-w+.23,y,hood-.005),(-.18,y,hood+.006)]
        return side+[(-x,y,z) for x,y,z in reversed(side)]
    rows=[front,front+.113,front+.291]
    for axle in (axle1,axle2):
        rows.extend([axle-arch-.031])
        for j in range(13):rows.append(axle-arch*cos(j*pi/12))
        rows.extend([axle+arch+.034])
    rows.extend([-.481,.205,.683,rear-.232,rear-.031,rear])
    shell(g,paint,[section(y) for y in sorted(rows)])
    # Roof silhouette, glazing and window reveals.
    y0=front+(.568 if van else .974)
    y1=front+(1.159 if van else 1.817)
    y3=rear-(.064 if van or tall else .394)
    y2=rear-(.143 if van else .415 if tall else 1.516 if kind=='coupe' else 1.26)
    top=width-.146 if not van else width-.084
    def cabin(y,h,w):
        shoulder=waist
        left=[(-w-.021,y,shoulder-.084),(-w,y,h-.03),(-w+.049,y,h),(-.345,y,h+.02)]
        return left+[(-x,y,z) for x,y,z in left[::-1]]
    shell(g,'glass',[cabin(y0,waist+.053,width-.063),cabin(y1,crown-.022,top),
                      cabin(y1+.21,crown,top),cabin(y2-.166,crown,top),cabin(y2,crown-.022,top),
                      cabin(y3,waist+.11,width-.059)])
    g.box(paint,(0,(y1+y2)/2,crown+.018),(2*top-.034,y2-y1+.147,.063),.029)
    g.box('graphite',(0,0,.362),(2*width-.297,rear-front-.291,.239),.023)
    for d in BOTH:
        e=(d*(width-.054),y0,waist)
        g.beam(paint,e,(d*top,y1,crown),.074,.051,.009)
        g.beam(paint,(d*(width-.042),y3,waist+.054),(d*(top-.014),y2,crown),.118,.118,.013)
        for y in [.021] + ([rear-.821] if tall or van else []):
            g.beam('graphite',(d*(width-.065),y,waist+.017),(d*(top+.007),y-.066,crown),.081,.047)
        g.box('chrome' if ring else 'black',(d*(width-.026),(y0+y3)/2,waist-.018),(.033,y3-y0,.026),.006)
        g.box('graphite',(d*(width+.012),0,bumper+.194),(.029,axle2-axle1-.85,.059),.012)
        if van:
            g.box(paint,(d*(width-.057),.77,(waist+crown)*.5),(.063,2.238,crown-waist-.026),.026)
        if tall:
            g.box('alloy',(d*(top-.145),(y1+y2)*.5,crown+.094),(.057,y2-y1,.078),.012)
        g.beam('seal',(d*(width-.064),-.693,waist),(d*(width+.089),-.706,waist+.123),.057,.064,.009)
        g.box(paint,(d*(width+.106),-.747,waist+.143),(.224,.138,.127),.033)
        g.box('chrome',(d*(width+.111),-.678,waist+.149),(.18,.027,.074),.013)
        for y in (-.817,.093,.824):
            g.box('seal',(d*(width+.006),y,.627),(.013,.009,.552))
            if y>-.42:g.box('pewter',(d*(width+.018),y-.149,waist-.168),(.03,.136,.038),.006)
        for y in (axle1,axle2):
            g.wire('black' if tall else paint,.026,halfcircle(d*(width-.027),y,R,arch,16))
            g.round('rubber',(d*(width-.253),y,R),(d*(width-.017),y,R),R,28)
            g.round('iron',(d*(width-.026),y,R),(d*(width-.009),y,R),R*.698,24)
            g.round('pewter',(d*(width-.007),y,R),(d*width,y,R),R*.572,28)
            g.round('steel',(d*(width+.004),y,R),(d*(width+.009),y,R),R*.23,18)
        # Separate fronts and tails read clearly in silhouette even with shallow depth of field.
        x=d*(width-.275)
        h=waist-.281
        g.box('graphite',(x,front-.027,h),(.394,.127,.176),.042)
        g.box('lens-white',(x,front-.079,h),(.347,.038,.123),.017)
        for u in (-.076,.072):
            g.round('head-pass' if lit else 'pewter',(x+u,front-.083,h),(x+u,front-.12,h),.053,14)
        g.box('head-pass' if lit else 'chrome',(x,front-.113,h-.066),(.267,.031,.027),.009)
        g.box('marker' if lit else 'reflector',(x+d*.186,front-.058,h),(.042,.094,.121),.013)
        g.box('black',(x,front-.048,bumper+.142),(.239,.099,.112),.025)
        g.box('chrome',(x,front-.102,bumper+.149),(.121,.011,.04))
        ht=waist-.108
        g.box('graphite',(x,rear+.008,ht),(.469,.11,.184),.031)
        g.box('lens-red',(x,rear+.048,ht),(.443,.049,.156),.022)
        for z in (ht-.037,ht+.038):
            g.box('tail-pass' if lit else 'lens-red',(x,rear+.08,z),(.352,.018,.043),.007)
        g.box('lens-red',(d*(width-.041),rear-.126,ht),(.061,.287,.137),.009)
        g.box('red',(d*(width-.212),rear+.077,bumper+.092),(.18,.012,.038))
        g.round('chrome',(d*.592,rear-.041,.21),(d*.592,rear+.099,.21),.049,14)
        g.round('shadow',(d*.592,rear+.095,.21),(d*.592,rear+.101,.21),.041,14)
    g.box('shadow',(0.,front-.034,waist-.319),(.736,.159,.267),.039)
    for j in range(6):g.box('zinc',(0.,front-.118,waist-.412+.04*j),(.66,.023,.008))
    g.box('seal',(0.,front-.02,.334),(.853,.182,.173),.033)
    g.box('seal',(0.,rear+.013,.344),(width*1.709,.16,.167),.028)
    g.box('iron',(0.,rear+.038,waist-.224),(.594,.073,.21),.023)
    g.box('linen',(0.,rear+.083,waist-.235),(.339,.013,.16),.004)
    g.box('pewter',(0.,rear+.077,waist-.076),(.829,.053,.027),.008)
    g.box('lens-red',(0.,rear-.16,crown-.044 if tall or van else waist+.041),(.319,.086,.042),.011)
    for j in range(7):
        g.box('seal',(.04*(j-3),rear+.092,waist-.229),(.019,.005,.075))

    return width,R,(axle1,axle2),front,rear

def traffic(g,shot):
    rng=Random(1803)
    parked=[(-6.919,-152+6.231*i,0.) for i in range(32)
            if any(a<-152+6.231*i<b for a,b in [(-154,-141),(-101,-83),(-49,-16),(12,44)])]
    vehicles=[(-4.41,-17.1,6.79),(-4.07,11.71,10.04),(.129,18.1,14.873),(3.798,8.993,-11.),(7.411,23.,-8.),(3.811,47.,-12.),(-3.995,74,12.),(-3.99,-67.,8.48)]
    kinds=('sedan','utility','coupe','sedan','wagon','sedan','panel','coupe')
    for k,(x,y,speed) in enumerate(vehicles+parked):
        kind=kinds[k] if k<len(vehicles) else rng.choice(kinds)
        color=rng.choice(('city1','graphite','red','navy','city2','pewter','ivory','zinc','rust'))
        if k==4:color='ivory'
        if k==3:color='graphite'
        with g.at((0,0,0),0 if speed>=0 else pi):
            width,r,axles,front,rear=sedan(g,kind,color,bool(speed),bool(k%2))
            if speed and k in (0,1,3,4,7):
                g.spot('Street headlamps',(0.,front-.259,.753),(.0,front-6.,-.23),DAY,225,.164,1.048,.791)
                g.lamp('Tail lamps',(0.,rear+.192,.711),(0.,rear+1.842,.04),FIRE,13.6,1.478,.081,2.531)
        c=move('Street traffic')
        g.parent('Parked' if not speed else 'Passing',c)
        if speed:
            rolling(g,c,shot,width,r,axles,speed)
            for f in (-3,N[shot]+4):key(c,'location',f,(x,y-(absolute_frame(f)-1)*speed/FPS,0.))
        else:c.location=(x+rng.uniform(-.153,.081),y,.002)


def rolling(g,c,shot,width,r,axles,speed):
    """The front row of traffic shares a road speed with its wheel rims."""
    orient=1 if speed>0 else -1
    for side in BOTH:
        for y in axles:
            spindle=move('Turn / passenger car',c)
            spindle.location=(side*width,orient*y,r)
            with g.at((0.,0.,0.),pi if side<0 else 0.):
                g.round('iron',(.003,0,0),(.01,0,0),r*.571,32)
                g.round('graphite',(.01,0,0),(.012,0,0),r*.522,32)
                g.round('alloy',(.011,0,0),(.018,0,0),r*.21,24)
                g.round('steel',(.017,0,0),(.02,0,0),r*.169,24)
                for i in range(8):
                    a=i*math.tau/8
                    g.beam('zinc',(.012,r*.111*cos(a),r*.111*sin(a)),(.017,r*.564*cos(a+.087),r*.564*sin(a+.087)),.027,.021)
            g.parent('Traffic rim',spindle)
            for f in range(-2,N[shot]+3):
                key(spindle,'rotation_euler',f,(speed*(absolute_frame(f)-1)/(FPS*r),0.,0.))

