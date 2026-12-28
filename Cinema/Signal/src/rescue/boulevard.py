"""East Pratt Avenue. Working street, layered storefronts and a dawn track."""
from unit import *
from weather import horizon,lens,droplets,bow_wave
from traffic import traffic

def shopfront(g,width,rng,kind,blocks,cast):
    # The entrance is one extra pane of depth behind the transom.
    dx=width/blocks
    awning=rng.random()<.63
    palette=rng.choice(('navy','red','pine','teal','graphite','rust','black'))
    g.box('cast1',(0,-.036,.337),(width,.18,.469))
    for j in range(blocks):
        x=(j+.5-blocks/2)*dx
        g.box(cast,(x-dx/2,-.17,2.24),(.254,.331,4.147))
        g.box('zinc',(x-dx/2,-.343,1.661),(.019,.032,2.676))
        interior=rng.random()<.383
        glaze='window'+rng.choice('ncww')+str(rng.randrange(1,4)) if interior else 'glaze'+str(rng.randrange(3))
        g.box(glaze,(x,-.071,1.887),(dx-.314,.04,2.622))
        for k in BOTH:g.box('black',(x+k*(dx*.5-.14),-.147,1.884),(.047,.071,2.66))
        g.box('graphite',(x,-.263,2.769),(dx-.201,.107,.055))
        g.box('black',(x,-.139,1.887),(.055,.04,2.651))
        if interior:
            g.box('emit-warm',(x,-.241,3.088),(dx-.477,.053,.041))
            g.box('iron',(x,-.112,.791),(dx-.355,.043,.425))
            for k in range(5):
                h=rng.uniform(.126,.658)
                g.box(rng.choice(('seal','city2','teal','cast1','rust')),(x+.186*(k-2),-.154,1.004+h*.5),(.17,.05,h))
        elif rng.random()<.46:
            for k in range(13):
                g.box('iron',(x,-.157,.697+.162*k),(dx-.329,.04,.124))
        if j==1:
            g.box('iron',(x,-.246,1.479),(1.412,.08,2.675))
            g.box('glaze1',(x,-.287,1.611),(1.238,.041,2.222))
            g.box('chrome',(x,-.337,1.475),(.029,.04,2.633))
            for sign in BOTH:g.post('steel',x+.097*sign,-.382,1.095,1.689,.011,8)
    g.box('cast2',(0,-.169,3.745),(width,.394,.891))
    g.box('graphite',(0,-.427,3.612),(width-.187,.061,.537))
    if rng.random()<.62:
        label=rng.choice(('PHARMACY','HOTEL','MARKET','DINER','PARKING','LAUNDRY','MOTORS','BANK','FURNITURE','CAFE','FRESH FOOD'))
        g.tag(label,rng.choice(('emit-warm','emit-cool','emit-white','emit-sodium','ivory')),(.16,-.503,3.619),min(width*.46,len(label)*.318),.301,tracking=1.2)
    if awning:
        g.box(palette,(0,-.778,3.194),(width-.14,1.276,.092),.007,rot=(.199,0,0))
        g.box(palette,(0,-1.397,2.994),(width-.159,.058,.203))
        g.box('gold',(0,-1.435,2.914),(width-.23,.021,.021))
    if kind in (0,1) and rng.random()<.75:
        g.lamp('Fluorescent wash',(0,-.618,2.749),(0,-2.747,.042),rng.choice((WARM,DAY,ARC)),rng.randrange(21,107),width*.845,.228)
    if rng.random()<.52:
        x=width*.367
        g.box('black',(x,-.772,5.241),(.179,1.535,2.147),.019)
        for d in BOTH:
            g.box('emit-amber' if rng.random()<.55 else 'emit-cool',(x+d*.108,-.784,5.218),(.041,1.352,1.95))
            g.tag(rng.choice(('24 H','LOFT','RX','P','INN')),'navy',(x+d*.14,-.794,5.319),1.143,.417,(d,0,0))
        for z in (4.707,5.776):g.round('iron',(x,-1.538,z),(x,.052,z),.025)

def window(g,x,y,z,w,h,rng,skin,near):
    lit=rng.random()<.275
    q='window'+rng.choice('wncwn')+str(rng.choices((0,1,2,3,4,5),weights=(2,3,3,2,.68,.224))[0]) if lit else 'glaze'+str(rng.randrange(4))
    g.box(q,(x,y,z),(w,.047,h))
    if not near:return
    g.box('steel' if skin==2 else 'graphite',(x,y-.036,z),(.049,.076,h+.03))
    g.box('iron',(x,y-.041,z+h*.151),(w,.046,.066))
    if lit and rng.random()<.71:
        frac=rng.uniform(.21,.77)
        g.box('glaze3',(x,y-.047,z+h*.5*(1-frac)),(w-.066,.03,h*frac))
        if rng.random()<.37:g.box('iron',(x+w*.091,y-.083,z-h*.362),(w*.28,.039,h*.263))
    if skin!=2:
        g.box('cast2',(x,y-.017,z-h*.5),(w+.182,.231,.15))
        g.box('cast1',(x,y+.003,z+h*.5),(w+.121,.134,.149))
        if not lit and rng.random()<.166:
            g.box('city3',(x,y-.321,z-h*.5+.301),(.711,.58,.453))
            for j in range(5):g.box('iron',(x,y-.623,z-h*.5+.202+.051*j),(.626,.027,.023))

def escape_stairs(g,x,floors):
    # Exterior ladders, punched landings and iron rails.
    iron='iron'
    for j in range(min(7,floors)):
        z=4.624+3.117*j
        g.box(iron,(x,-.742,z),(4.773,1.341,.107))
        g.box(iron,(x,-1.412,z+1.027),(4.738,.07,.079))
        g.box(iron,(x,-1.412,z+.423),(4.738,.047,.051))
        for i in range(23):g.post(iron,x-2.347+i*.213,-1.411,z,z+1.026,.015,6)
        for k in BOTH:
            g.beam(iron,(x+2*k,-1.394,z),(x+2*k,0,z-.713),.055,.055)
            g.box(iron,(x+2.368*k,-.718,z+1.022),(.071,1.372,.063))
            g.beam(iron,(x+2.321*k,-1.416,z),(x+2.321*k,-1.416,z+1.061),.057,.057)
        if j>0:
            for k in BOTH:
                g.beam(iron,(x-1.584,-.746+.332*k,z-3.087),(x+1.339,-.746+.332*k,z),.106,.071)
            for i in range(13):
                g.box(iron,(x-1.626+i*.234,-.746,z-3.009+i*.246),(.248,.666,.051))

def frontage(g,width,floors,rng,skin,near):
    dx=3.117 if skin!=2 else 3.645
    height=4.4+dx*floors
    brick=rng.choice(('cast0','brick','cast1','city1','cast2')) if skin!=2 else 'city1'
    count=max(3,round(width/(2.61 if skin!=2 else 1.986)))
    w=width/count
    g.box(brick,(0,7.2,height*.5),(width-.042,14.4,height))
    if near:shopfront(g,width,rng,skin,count,brick)
    else:g.box('city0',(0,-.016,1.739),(width,.05,3.472))
    for i in range(floors):
        z=4.215+dx*i
        g.box('city1' if skin==2 else 'cast1',(0,-.125,z),(width,.328,.325 if i==0 else .154))
        if skin!=2 and i%4==0:
            g.box('cast2',(0,-.102,z+.246),(width,.264,.105))
        for k in range(count):
            x=(.5+k-count*.5)*w
            if skin==2:
                window(g,x,-.104,z+dx*.5,w-.066,dx-.338,rng,skin,near and i<6)
            elif skin==0:
                window(g,x,-.111,z+dx*.5,w*.656,dx*.568,rng,skin,near and i<6)
            else:
                window(g,x,-.147,z+dx*.5,w*.731,dx*.681,rng,skin,near and i<6)
            if i==0 and (skin in (0,2) or k%3==0):
                g.box('iron' if skin==2 else 'city2',(x-w*.5+.04,-.176,(height+4.216)*.5),(.067 if skin==2 else .257,.354,height-4.216))
    for j in BOTH:
        for i in range(min(floors,12)):
            z=4.226+dx*(i+.5)
            for k in range(4):
                c='glaze'+str(rng.randrange(4)) if rng.random()<.71 else 'windown'+str(rng.randrange(3))
                g.box(c,(j*width*.5,1.892+3.272*k,z),(.071,1.76,dx*.563))
    for q,m in [(.062,.352),(.227,.149),(.357,.557)]:
        g.box('cast2' if skin==1 else 'iron',(0,6.87,height+q),(width+m,14.22+m,.147))
    g.box('city0',(rng.uniform(-.28,.28)*width,3.721,height+1.13),(width*.32,4.138,2.557))
    if rng.random()<.48:
        x=rng.uniform(-.24,.24)*width;y=4.86
        for a,b in ((-1,-1),(-1,1),(1,-1),(1,1)):
            g.beam('iron',(x+1.309*a,y+1.293*b,height),(x+.93*a,y+.921*b,height+4.31),.111)
        g.post('rust',x,y,height+3.5,height+6.862,1.755,17)
        for aa in range(5):g.post('iron',x,y,height+3.76+aa*.614,height+3.824+aa*.614,1.794,19)
        g.post('iron',x,y,height+6.84,height+7.221,1.853,19,.094)
    if near and skin==0 and width>8:escape_stairs(g,width*.221,floors)

def street(g):
    rng=Random(80317)
    blocks=[(-169,-130),(-112,-69),(-54,-14),(2,49),(68,103),(116,158)]
    for side in BOTH:
        curb=9.834 if side>0 else -8.532
        front=curb+side*3.852
        for i,(a,b) in enumerate(blocks):
            n=3 if b-a>46 else 2
            near=-96<a<21
            f=a
            for q in range(n):
                stop=b if q==n-1 else f+(b-f)/(n-q)*rng.uniform(.81,1.182)
                d=rng.uniform(0,.43)
                with g.at((front+side*d,(f+stop)*.5,.156),-side*pi*.5):
                    skin=rng.choice((0,1,2,2)) if i!=2 else (q+1)%3
                    stories=rng.randint(5,11)+(rng.randint(2,7) if skin==2 else 0)
                    frontage(g,stop-f,stories,rng,skin,near)
                    if a<-96:
                        # An independent shop seed preserves existing lot dimensions.
                        streetunit=Random(775*(i+1)+382*q+79*side)
                        piers=max(3,round((stop-f)/(2.61 if skin!=2 else 1.986)))
                        shopfront(g,stop-f,streetunit,skin,piers,'city2')
                        for j in range(piers):
                            dx=(stop-f)/piers
                            x=(j+.5-piers*.5)*dx
                            g.box('iron',(x,-.197,5.795),(.084,.08,2.981))
                            g.box('steel',(x,-.197,6.304),(dx-.128,.081,.108))
                f=stop
            g.box('cast1',(curb+side*10,(a+b)*.5,.04),(20,b-a,.227))
            for k in range(20):
                x=curb+side*1.931
                y=a+(k+.5)*(b-a)/20
                g.box('pavement',(x,y,.143),(3.849,(b-a)/20-.016,.061),.009)
                g.box('cast3',(curb+side*.11,y,.043),(.242,(b-a)/20-.015,.25),.01)
            for k in (a+.51,b-.51):
                g.box('yellow',(curb+side*.667,k,.176),(.821,.811,.009))
                for j in range(7):g.box('iron',(curb+side*(.313+.115*j),k,.182),(.021,.752,.009))
            for k in (a+.414,a+10.02,b-3.54):
                g.box('iron',(curb-side*.211,k,.002),(.416,.714,.012))
                for j in range(11):g.box('shadow',(curb-side*.22,k-.291+.057*j,.008),(.375,.036,.009))
            for k in (a+.291,b-.322):
                g.post('iron',curb+side*.51,k,.146,.943,.098,10)
                g.post('yellow',curb+side*.51,k,.77,.87,.102,10)
        for step in range(12):
            x=side*rng.uniform(26,41);y=-100+23.8*step;h=rng.uniform(22,82)
            g.box('city0',(x,y,h*.4997),(15.3,20.8,h))
            for i in range(int(h/3.6)):
                z=2.72+3.56*i
                g.box('glaze2',(x-side*7.65,y,z),(.041,20.28,1.811))
                if rng.random()<.38:g.box('windoww2',(x-side*7.734,y+.041,z),(.042,rng.uniform(5,19),1.59))
    for step in range(20):
        w=rng.uniform(11,32);h=rng.uniform(17,87)
        x=-135+step*14
        if x-w*.5<12 and x+w*.5>-4:continue
        y=rng.uniform(157,247)
        g.box('city2',(x,y,h*.5),(w,17,h))
        for j in range(int(h/3.29)):
            g.box('glaze0',(x,y-8.524,2+j*3.28),(w-.741,.125,1.424))
        if step%3==0:g.post('iron',x,y,h,h+11,.081,8)
    # Four moving lanes, two parking strips. Dashes, patch seams and painted studs.
    g.box('road',(0,9,-.153),(134,408,.3))
    for k in (-1,1):
        g.box('yellow',(1.913+k*.128,0,-.001),(.089,306,.006))
    for x in (-5.89,-2.016,5.89,9.07):
        for i in range(-21,19):
            d=7.812*i
            if (x==-2.016 or x==5.89) and any(a<d<b for a,b in blocks):
                g.box('white',(x,d,.001),(.124,3.101,.005))
            if (x==-5.89 or x==9.07) and any(a+3.93<d<b-3.89 for a,b in blocks):
                g.box('white',(x,d,.001),(.081,7.765,.005))
            if x==-2.016:
                g.box('iron',(1.917,d+.247,.008),(.146,.107,.031),.004)
                g.box('gold',(1.917,d+.298,.015),(.116,.019,.027))
    for y in (-130,-112,-69,-54,-14,2,49):
        for i in range(-8,9):
            g.box('white',(i*1.007+.7,y,.001),(.535,3.31,.005))
        g.box('white',(-3.241 if y in (-130,-69,-14) else 5.345,y+(-2.63 if y in (-130,-69,-14) else 2.63),.002),(7.5,.433,.006))
        g.round('iron',(-.973,y+4.753,-.017),(-.973,y+4.753,.002),.348,42)
        for i in range(7):g.box('graphite',(-.973+.066*(i-3),y+4.753,.006),(.033,.365,.004))
    for i in range(79):
        x=rng.uniform(-8.,9.69);y=rng.uniform(-141.,40.)
        pts=[]
        for k in range(rng.randrange(7,31)):
            x+=rng.uniform(-.12,.13);y+=rng.uniform(.026,.233)
            pts.append((x,y,.0011))
        g.wire('black',.0047,pts)


def traffic_lamps(g):
    rng=Random(7197)
    for sign in BOTH:
        x=-8.98 if sign<0 else 10.26
        for i,y in enumerate((-157.,-138.,-115.,-94.,-73.,-51.,-35.,-16.17,6.,25.,46.,71.,92.,121.)):
            g.post('iron',x,y,.149,.619,.2,12,.162)
            g.post('graphite',x,y,.492,7.874,.119,14,.068)
            g.post('steel',x,y,1.414,1.578,.13,12)
            g.post('steel',x,y,6.21,6.37,.093,12)
            g.wire('graphite',.052,[(x,y,7.61),(x-.173*sign,y,7.917),(x-.677*sign,y,8.163),(x-1.771*sign,y,8.363),(x-2.64*sign,y,8.451)],1)
            g.beam('iron',(x,y,7.071),(x-1.018*sign,y,8.219),.042)
            g.box('iron',(x-2.761*sign,y,8.422),(.921,.412,.145),.047)
            g.box('emit-sodium',(x-2.747*sign,y,8.349),(.73,.33,.073),.032)
            if y<=46:
                g.lamp('Sodium arc',(x-2.747*sign,y,8.223),(x-4.144*sign,y-.78,.116),WARM,rng.uniform(250.,654.),.814,.312,2.941)
            if i%2:
                g.box('seal',(x,y-.147,3.572),(.578,.066,.776),.018)
                g.box('white',(x,y-.185,3.572),(.529,.016,.72))
                g.tag('30','navy',(x,y-.204,3.511),.371,.363,font='Arial Narrow Bold')
                g.tag('SPEED','navy',(x,y-.204,3.794),.379,.091)
                g.box('red',(x,y-.151,2.71),(.325,.067,.431))
                g.tag('P','ivory',(x,y-.192,2.713),.145,.211)
            if sign<0 and -169<y<57:
                # Hydrants and old tree grates near the camera-facing curb.
                g.post('red',x-.34,y+.917,.171,.868,.159,12)
                for z in (.23,.31,.738,.794):
                    g.post('rust',x-.34,y+.917,z,z+.043,.181,12)
                g.round('red',(x-.34,y+.678,.612),(x-.34,y+1.161,.612),.096,12)
                g.post('gold',x-.34,y+.917,.84,.96,.139,12,.03)
                if i%2==0:
                    for j in range(5):
                        g.post('iron',x-.321,y+2.313+j*1.211,.16,1.261,.041,10)
                        g.box('graphite',(x-.321,y+2.313+j*1.211,1.341),(.164,.19,.241),.052)
    for y,name in ((-128.61,'HUDSON'),(-112.73,'RIVER ST'),(-67.84,'LINCOLN'),(-54.778,'PARK ST'),(-13.62,'PRATT AVE'),(1.11,'5TH ST'),(48.812,'WELLS ST'),(66.8,'WEST 9TH')):
        for sign in BOTH:
            p=10.462 if sign>0 else -9.119
            g.post('iron',p,y,.112,8.401,.124,12,.091)
            g.beam('iron',(p,y,6.459),(p-sign*8.924,y,6.455),.098,.064)
            g.beam('iron',(p,y,7.759),(p-sign*7.722,y,6.473),.039,.042)
            for dx in (3.833,7.028):
                x=p-sign*dx
                for x1 in (-.081,.081):g.post('iron',x+x1,y,5.472,6.472,.021,8)
                g.box('hazard',(x,y,5.612),(.536,.42,1.351),.057)
                g.box('black',(x,y-.223,5.607),(.486,.068,1.273),.024)
                for j in range(3):
                    lit=(j==0 and sign<0)
                    z=5.217+.393*j
                    if sign<0:
                        g.round('seal',(x,y-.234,z),(x,y-.412,z),.181,14,.151)
                        g.round('emit-green' if lit else 'glaze0',(x,y-.402,z),(x,y-.429,z),.13,19)
                    else:
                        g.box('iron',(x,y-.269,z),(.367,.066,.336),.013)
            if sign>0:
                g.box('teal',(p-5.661,y-.039,7.063),(2.213,.093,.592))
                g.tag(name,'ivory',(p-5.661,y-.096,7.051),1.925,.287)
            else:g.lamp('Green scatter',(p-sign*6.41,y-.519,5.112),(.022,y-5.,.06),(.194,1.,.44),32,.225,.118)
        for j in range(3):g.sag('graphite',.017,(10.463,y+.32*j,8.39+j*.057),(-9.118,y+.32*j,8.37+j*.057),.59+j*.195)
    for j in range(4):
        for a,b in ((-77,-53),(-53,-31),(-31,-11),(-11,13),(13,39),(39,71)):
            g.sag('graphite',.014,(-9.317+j*.238,a,9.52+j*.053),(-9.317+j*.238,b,9.52+j*.053),.597+j*.166)

def camera(shot):
    end=N[shot]
    for f in range(-1,end+3):
        t=(f-1)/(end-1)
        q=.62*t+.38*ease(t)
        y=drive_y(f)
        if shot=='run-wide':
            eye=(4.16+4.728*q,y-21.344+14.071*q,.793+.918*q)
            look=(-.915+1.005*q,y-1.117,1.648-.217*q)
            focus=(.723,y-2.163,1.577)
            pin_camera(f,eye,look,35.36,focus,3.4,0.)
        else:
            # Crash car on a low rig. It gives up just enough speed
            # to let the grille run through the frame and reveal the tire.
            eye=(1.978+2.417*q+.846*sin(pi*q)-1.251*ease((q-.49)/.59),y-7.236+6.682*q,.492-.197*q)
            # The front contact patch and the quarter strobe both stay
            # in the middle 1844 lines at the end of the pass.
            tilt=1.028-.501*ease(min(1.,q*1.418))+.091*ease((q-.263)/.396)
            look=(.612+.407*q,y-3.296+1.189*q,tilt)
            focus=(1.015,y-3.411+1.004*ease(min(1.,q*1.649)),.821)
            pin_camera(f,eye,look,31.008,focus,2.8,-.013+.014*q)

def make(mat,shot,road):
    horizon()
    g=Rig(mat)
    street(g);traffic_lamps(g)
    horizon_layers(g)
    if shot=='run-wide':
        from elevated import train
        train(mat)
    cross_streets(g)
    local_color(g)
    g.parent('Pratt avenue',None)
    traffic(g,shot)
    # Building-scale warm practicals skim the rescue side as the truck
    # crosses each pool of illumination. The mild fill follows the camera.
    for i,y in enumerate((-133.,-108.,-82.,-59.,-38.,-16.,7.)):
        g.lamp('Bakery or bus shelter',(-9.,y,3.921),(-.481,y-.662,1.343),MILK if i%2 else SODIUM,446,8.7,1.331)
        g.lamp('Storefront bounce',(9.725,y-1.373,4.765),(1.422,y+1.317,1.537),ARC if i%2 else MILK,729,12.1,1.645)
    g.parent('Storefronts',None)
    g.lamp('Sky opening',(4.331,-2.86,7.449),(0.,0.,1.3),DAY,391,7.431,3.951)
    g.lamp('Warm rim',(-3.221,1.119,4.141),(0.,.741,1.603),WARM,391,6.441,.755)
    g.parent('Book lights',road)
    droplets(mat,shot)
    bow_wave(mat,road,shot)
    camera(shot)
    lens()


def horizon_layers(g):
    # The river bridge provides a scale break between the foreground and dawn.
    # The deck is under the sun disk at the approach angle.
    with g.at((0.,75.73,6.94),.051):
        g.box('iron',(0,0,0),(51.,4.211,.394))
        for j in BOTH:
            g.box('graphite',(0,j*1.981,.284),(51.,.226,.364))
            g.box('steel',(0,j*2.12,-.271),(51.,.096,.074))
            g.box('steel',(0,j*2.147,.556),(51.,.066,.052))
            g.box('iron',(0,j*2.038,1.288),(51.,.042,.062))
            g.box('graphite',(0,j*2.04,1.555),(51.,.28,.121))
            for i in range(-18,18):
                k=i*1.221
                g.post('steel',k,j*2.033,.37,1.517,.048,8)
                g.beam('iron',(k,j*2.061,.509),(k+1.173,j*2.062,1.535),.084)
            x=j*8.163+.553
            g.box('city2',(x,0,-3.572),(1.123,3.64,6.742),.073)
            g.beam('graphite',(x,-1.412,-2.61),(x-j*3.487,-1.411,-.244),.284,.229)
            g.box('cast2',(x,-.166,-.620),(3.763,4.162,.632),.037)
            g.box('cast1',(x,0,-6.499),(1.788,3.841,.81),.103)
        for i in range(-7,8):
            g.box('emit-sodium',(2.143*i,-1.645,-.369),(.528,.466,.126))
        for i in range(-4,5):
            x=i*4.322+1.721
            g.post('iron',x,-1.712,.261,3.26,.057,8)
            g.box('emit-amber',(x,-1.712,3.177),(.144,.559,.109))
        g.round('iron',(-22,-1.75,3.196),(21,-1.75,3.196),.024,6)
    # Stepped towers and setback crowns. Imperfect silhouettes survive the haze.
    rng=Random(4683)
    sites=[(-4.26,135.7,13.22,6.47),(.911,162.81,16.33,5.23),(5.472,178.21,12.56,3.6),
           (10.44,188.31,26.2,5.82),(15.68,174.91,30.41,5.67),(-12.92,129.81,25.17,7.211)]
    for x,y,h,w in sites:
        g.box('city1',(x,y,h*.5),(w,6.,h))
        g.box('cast2',(x,y,h),(w+.233,6.189,.241))
        g.box('city0',(x+.309,y+.561,h+.632),(w*.728,4.837,1.336))
        g.box('city1',(x-.352,y-.832,h+1.537),(w*.469,1.891,.671))
        for k in range(3):
            xx=x+rng.uniform(-1.5,1.5)
            g.post('graphite',xx,y,h+.761,h+rng.uniform(1.948,4.714),.049,7)
        for f in range(int(h//2.786)):
            for j in range(4):
                g.box(rng.choice(('glaze0','glaze1','glaze2','windoww2','windoww1','windowc1')),(x+(j-1.518)*w*.223,y-3.022,1.616+2.786*f),(w*.161,.082,1.339))
    for x,y in ((-18.71,88.86),(-52.84,126.31),(36.722,121.217),(22.591,168.256)):
        for k in range(7):
            z=8.2+6.215*k
            g.box('cast1',(x,y,z),(8.741-k*.712,8.211-k*.818,6.25))
            g.box('glaze1',(x,y-4.123+k*.409,z),(7.947-k*.712,.116,1.781))
            g.box('city0',(x,y,z+3.141),(9.28-k*.712,8.84-k*.818,.107))
        g.post('graphite',x,y,48.,57.33,.104,7)
        g.post('emit-live',x,y,57.1,57.41,.176,7)

def local_color(g):
    # Sidewalk rhythms, canopies, metallic gate tracks, trees, handrails and service clutter.
    rng=Random(453992)
    for x,y in ((-9.93,-95.184),(-9.84,-76.8),(-10.415,-42.19),(-10.421,-21.071),(-10.32,16.061),(-10.37,41.951)):
        with g.at((x,y,.185),pi/2):
            g.box('iron',(0.,.419,2.512),(5.21,1.65,.104),.024)
            g.box('pewter',(0.,.427,2.622),(5.171,1.592,.107),.032)
            for x in (-2.402,.721,2.402):
                g.post('graphite',x,1.114,0.,2.528,.055,10)
                g.box('steel',(x,1.057,1.21),(.061,.077,2.36))
            g.box('glaze0',(-.913,1.24,1.301),(3.372,.029,2.212))
            g.box('city0',(1.568,1.049,1.224),(1.666,.167,2.367))
            g.box('windowc4',(1.568,.951,1.28),(1.453,.107,2.132))
            for j in range(11):
                g.box('navy',(1.523,.89,.432+j*.103),(1.292,.02,.051))
            for i in range(2):g.box('emit-cool',(-1.192+i*2.412,.022,2.417),(1.916,.211,.048))
            g.tag('BUS','navy',(1.313,.878,1.931),.882,.383,font='Arial Narrow Bold')
            g.box('zinc',(-.821,.374,.506),(2.656,.579,.093),.041)
            for i in (-1,0,1):g.box('iron',(-.795+i*1.187,.323,.299),(.17,.486,.438),.027)
    for i,y in enumerate((-104.,-90.4,-74.15,-47.83,-27.721,-18.36,8.308,26.1,32.47,43.74)):
        x=-9.536
        # Reduced door bays and parking signs.
        for j in range(2+(i%3)):
            xx=x+rng.uniform(-.146,.028);yy=y+j*.75
            g.box('city0',(xx,yy,.742),(.53,.503,1.16),.061)
            g.box(rng.choice(('red','cast1','navy','iron')),(xx,yy,1.304),(.592,.578,.153),.032)
            g.box('iron',(xx+.266,yy,1.152),(.024,.361,.122),.008)
            for u in BOTH:g.round('black',(xx-.094,yy+.148*u,.23),(xx+.054,yy+.148*u,.23),.082,10)
    for i in range(9):
        y=-58.261+i*9.16
        if -16.<y<6:continue
        # Disc drains in the tire-polished left gutter.
        x=-5.088+rng.uniform(-.44,.4)
        g.post('iron',x,y,-.018,.002,.323,28)
        g.post('graphite',x,y,-.003,.004,.293,24)
        for q in range(-3,4):
            g.box('steel',(x+.071*q,y,.005),(.037,.195+.047*(3-abs(q)),.004))


def cross_streets(g):
    """Return façades, wet intersecting lanes and a second vanishing point."""
    rng=Random(6132)
    for y in (-121.,-61.5,-6.,58.5):
        x=-8.78
        for sign in BOTH:
            s=sign
            with g.at((0.,y,0.),pi*.5 if s<0 else -pi*.5):
                g.box('road',(0.,82.,-.134),(17.81,32.,.261))
                for j in BOTH:
                    g.box('yellow',(j*.119,41.636,.001),(.089,64.334,.004))
                    for k in range(7):
                        lane=j*3.512;d=11.6+k*8.069
                        g.box('white',(lane,d,.001),(.114,3.101,.005))
                    # Lamp heads and paired red lights over the side road.
                    g.post('iron',j*8.248,21.581,.0,6.484,.11,12,.067)
                    g.box('iron',(j*4.072,21.581,6.397),(8.363,.081,.091))
                    for k in (2.,5.34):
                        g.box('hazard',(j*k,21.58,5.827),(.531,.408,1.283),.068)
                        g.box('black',(j*k,21.336,5.825),(.477,.074,1.239),.03)
                        for n in range(3):
                            z=5.439+n*.389
                            g.round('graphite',(j*k,21.304,z),(j*k,21.036,z),.164,12,.133)
                            g.round('emit-live' if n==2 else 'glaze1',(j*k,21.029,z),(j*k,21.069,z),.119,15)
                    for d in (17.65,31.08,46.22,60.3):
                        g.post('iron',8.427*j,d,.129,7.088,.104,12,.067)
                        g.box('iron',(7.46*j,d,7.082),(2.189,.125,.128))
                        g.box('emit-sodium',(6.809*j,d,7.02),(.819,.341,.062))
                    g.box('pavement',(j*10.919,47.419,.041),(4.481,64.197,.211))
                    if y<-90 or s<0:
                        for d in (34.9,49.64,64.41):
                            with g.at((j*11.927,d,.171),-pi*j*.5):
                                frontage(g,14.7,rng.randrange(5,11),rng,rng.randrange(3),False)
                                for n in range(6):
                                    xx=(n-2.5)*2.399
                                    g.box(rng.choice(('windowc2','windoww1','city1','glaze2')),(xx,-.107,1.77),(2.143,.13,2.958))
                                    g.box('iron',(xx,-.187,1.83),(.097,.078,3.158))
                                g.box('emit-warm',(0,-.293,3.741),(14.3,.091,.079))
                # Far end of the block. Layer two widths in silhouette.
                for j in (-1,0,1):
                    height=rng.uniform(9.,39.6)
                    dx=j*12.628
                    dy=74.+rng.uniform(.0,6.)
                    g.box('city1',(dx,dy,height*.5),(12.728,6.813,height))
                    for k in range(int(height/3.361)):
                        for p in range(5):
                            g.box(rng.choice(('windowc1','windoww1','glaze2','city1','windoww3')),
                                  (dx+2.316*(p-2),dy-3.442,1.719+3.361*k),(1.912,.113,1.806))
                if s<0:
                    # Cross traffic waits on red. Headlamps pick up rain in the cross street.
                    from traffic import sedan
                    for k in range(4):
                        a=rng.choice(('red','ivory','navy','city1','steel'))
                        with g.at((2.527,17.671+6.453*k,.0),0):
                            sedan(g,('sedan','wagon','utility','sedan')[k],a,True,True)
                    g.lamp('Held at red',(2.526,15.135,.643),(2.339,10.843,.027),ARC,36,.714,.18)

