"""Type III van cutaway and compartment body for Medic 07. The nose faces -Y."""
from formed import *
import running_gear
R=.444
# Radius at the contact patch under load. The tread extends just below grade.
LOADED=.432
FRONT=-2.421
REAR=1.986
ARCH=.544

def shell(g,mat,rings,cap=True):
    size=len(rings[0]);p=[];faces=[]
    for ring in rings:
        i=len(p)
        if i:
            for j in range(size):
                a=i-size+j;b=i-size+(j+1)%size
                faces.append((a,b,b+size,a+size))
        p+=ring
    if cap:faces.extend([tuple(reversed(range(size))),tuple(range(len(p)-size,len(p)))])
    g.geo(mat,p,faces)

def halfcircle(h,y,z,r,n=30):
    return [(h,y+r*cos(pi*i/n),z+r*sin(pi*i/n)) for i in range(n+1)]
def rim(g,h,y,z,r,width,mat,thickness=.035):
    loops=[]
    for j in range(29):
        a=(j/28)*pi
        loops.append([(h+x,y+rr*cos(a),z+rr*sin(a)) for x,rr in
                      ((0,r-width*.42),(thickness*.55,r-width*.38),(thickness,r),(thickness*.96,r+width*.44),(thickness*.61,r+width*.61),(0,r+width*.64))])
    shell(g,mat,loops)
def sweep_mid(g,keyside,edges):
    # Wheel clearance cuts through the lower half of the body. Fender skirts are separate.
    for i in range(2):
        mat=('ivory','red')[i]
        a,b=(.48,1.405) if not i else (1.145,1.316)
        rows=[]
        for y,width,zBase,zTop in edges:
            d=min(ARCH,abs(y-FRONT))
            z=R+sqrt(max(0.,ARCH**2-d**2)) if d<ARCH else zBase
            top=zTop if not i else min(b,zTop-.023)
            bottom=z if not i else a
            if i and top<=bottom:continue
            w=width+(.004 if i else 0)
            def half(sign):
                if i:
                    return [(sign*(w-.002),y,bottom),(sign*w,y,bottom+.012),(sign*w,y,top-.006),(sign*(w-.001),y,top)]
                return [(sign*(w-.057),y,bottom),(sign*(w-.008),y,bottom+.048),
                        (sign*w,y,max(1.034,bottom+.061)),(sign*(w-.004),y,top-.131),
                        (sign*(w-.032),y,top-.054),(sign*(w-.075),y,top-.021),(sign*(w-.194),y,top-.006),
                        (sign*(w-.55),y,top+.016)]
            rows.append(half(-1)+half(1)[::-1])
        if i:
            for side in BOTH:
                for j in range(len(rows)-1):
                    a=rows[j];b=rows[j+1];ix=5 if side>0 else 1
                    g.glasspane(mat,[a[ix],a[ix+1],b[ix+1],b[ix]])
        else:shell(g,mat,rows)
def cab(g,rolling):
    nose=[(-3.481,.92,.542,1.284),(-3.456,.953,.514,1.338),(-3.297,1.009,.493,1.392)]
    for j in range(21):
        a=pi*j/20
        y=FRONT-ARCH*cos(a)
        nose.append((y,1.052-.019*clamp(-(y+2.47)*1.9),.442,1.421+.056*clamp((y+3.1)/1.14)))
    nose.extend([(-1.621,1.045,.486,1.475),(-.878,1.032,.486,1.464),(-.618,1.021,.503,1.464)])
    sweep_mid(g,'ivory',nose)
    for side in BOTH:
        y0=-3.163
        for z,h in ((1.089,.012),(1.35,.014)):
            g.wire('gold',h*.5,[(side*(w+.003),y,z) for y,w,_,_ in nose if y>-3.422])
        g.wire('graphite',.008,[(side*x,y,z) for x,y,z in [(.829,-3.435,1.335),(.873,-3.302,1.391),(.9,-2.958,1.426),(.92,-2.264,1.474),(.918,-2.18,1.488)]])
        g.wire('graphite',.006,[(side*x,y,z) for x,y,z in [(1.054,-1.776,.495),(1.054,-1.776,.955),(1.054,-1.922,1.09),(1.055,-1.988,1.401),(.99,-2.027,1.525)]])
        g.wire('graphite',.005,[(side*x,y,z) for x,y,z in [(1.045,-.742,.5),(1.043,-.742,1.363),(.99,-.742,1.598),(.95,-.742,2.18)]])
        g.wire('black',.007,[(side*1.046,-.747,.504),(side*1.053,-1.784,.504)])
        g.box('seal',(side*1.051,-1.276,.539),(.062,.981,.087),.021)
        g.box('black',(side*1.053,-.979,1.255),(.04,.24,.099),.02)
        g.box('graphite',(side*1.08,-.979,1.271),(.038,.175,.042),.01)
        g.round('alloy',(side*1.063,-.905,1.224),(side*1.084,-.905,1.224),.015,12)
        g.box('iron',(side*1.031,-1.27,.43),(.238,.98,.089),.019)
        g.box('alloy',(side*1.042,-1.27,.475),(.205,.956,.017),.005)
        for i in range(24):
            g.box('seal',(side*1.047,-1.71+i*.038,.486),(.124,.023,.008),.001)
        g.box('graphite',(side*1.154,-1.27,.426),(.016,.904,.026),.005)
        g.tag('07','navy',(side*1.0378,-1.274,.825),.376,.232,(side,.0175,-.016),font='Arial Black')
        g.tag('P A R A M E D I C','navy',(side*1.0346,-1.276,.637),.626,.055,(side,.0175,-.016),font='Arial Narrow Bold')
        rim(g,side*1.046,FRONT,R,.532,.091,'ivory',side*.042)
        rim(g,side*1.077,FRONT,R,.508,.017,'seal',side*.01)
        g.box('rubber',(side*.948,-1.871,.386),(.346,.04,.446),.016)
        g.box('iron',(side*.946,-1.857,.283),(.326,.01,.051),.004)
        for x in [.814,.868,1.042,1.096]:
            g.round('zinc',(side*x,-1.872,.348),(side*x,-1.85,.348),.01)
        g.box('reflector',(side*1.06,-2.03,1.311),(.016,.148,.041),.006)
        g.box('marker',(side*1.067,-2.032,1.317),(.012,.122,.018),.004)
    # Sculpted rear wall, header and swept roof.
    def cabin_section(y,z,w):
        left=[(-w+.073,y,2.145),(-w-.004,y,2.164),(-w-.023,y,2.179),(-w,y,z-.072),(-w+.04,y,z-.025),(-w+.127,y,z-.005),(-.442,y,z+.02)]
        return left+[(-x,u,t) for x,u,t in left[::-1]]
    shell(g,'ivory',[cabin_section(y,z,w) for y,z,w in [
        (-1.622,2.236,.931),(-1.498,2.281,.911),(-1.335,2.315,.91),(-.812,2.304,.914),(-.644,2.261,.917)]])
    cabin(g,rolling)
    # Tinted laminated screen with swept rubber corners. Thin defroster seams along the dash.
    def winpoint(x,z,d):
        return (x,-2.206+.838*(z-1.468)+.045*(x/.94)**4-d,z)
    for mi,mat in ((1,'screen'),):
        lo=1.465+.023*mi;hi=2.239-.026*mi
        for i in range(24):
            s0=i/12-1;s1=(i+1)/12-1
            def p(q,upper):
                z=(hi-.039*q**4) if upper else (lo+.017*q**4)
                return winpoint((.96-.069*(z-lo)-.023*mi)*q,z,.017*mi+.038)
            g.glasspane(mat,[p(s0,0),p(s1,0),p(s1,1),p(s0,1)])
            for upper in (0,1):g.round('seal',p(s0,upper),p(s1,upper),.019,8)
    for side in BOTH:
        # Formed A-post and cowl join the two independent glass panes.
        g.beam('ivory',(side*.963,-2.113,1.476),(side*.881,-1.501,2.205),.154,.157,.025)
        g.beam('seal',(side*.939,-2.192,1.472),(side*.872,-1.629,2.198),.044,.047,.009)
        g.beam('ivory',(side*.998,-2.113,1.481),(side*.947,-1.498,2.189),.093,.121,.019)
        g.beam('ivory',(side*.961,-.738,1.344),(side*.893,-.756,2.198),.199,.272,.022)
        g.beam('black',(side*1.021,-.859,1.471),(side*.961,-.859,2.204),.073,.065,.012)
        g.beam('ivory',(side*.971,-.873,2.156),(side*.973,-1.529,2.164),.102,.105,.013)
        g.beam('seal',(side*1.016,-2.067,1.465),(side*1.023,-.783,1.463),.068,.09,.017)
        for mi,mat in ((1,'sidewindow'),):
            margin=.029*mi
            profile=[(-2.065+margin,1.466+margin),(-2.051+margin,1.572),(-1.546+margin,2.178-margin),
                     (-1.457+margin,2.204-margin),(-.896-margin,2.203-margin),(-.852-margin,2.157-margin),
                     (-.823-margin,1.555),(-.84-margin,1.49+margin),(-.897-margin,1.462+margin)]
            points=[(side*(1.034-.084*(z-1.468)+.007*mi),y,z) for y,z in profile]
            g.glasspane(mat,points)
            if mi==1:g.closed('seal',.008,points)
        g.box('seal',(side*1.017,-1.421,1.475),(.063,1.179,.049),.013)
        g.beam('seal',(side*1.037,-1.772,1.498),(side*.995,-1.706,1.936),.021,.031,.007)
        g.glasspane('graphite',[(side*1.053,-2.003,1.508),(side*1.053,-1.788,1.508),(side*1.024,-1.774,1.853)])
        # Braced two-part trailer mirror with indicator and visible bolted feet.
        for z in (1.381,1.55):
            g.box('black',(side*1.031,-1.89,z),(.116,.123,.09),.015)
            g.beam('black',(side*1.05,-1.89,z),(side*1.364,-1.967,z+.094),.049,.038,.008)
            g.beam('graphite',(side*1.325,-1.96,z+.088),(side*1.401,-1.966,z+.174),.035,.032,.006)
        g.box('black',(side*1.376,-1.956,1.788),(.224,.17,.435),.042)
        g.box('graphite',(side*1.376,-2.035,1.818),(.211,.04,.233),.018)
        g.box('reflector',(side*1.376,-2.057,1.731),(.181,.016,.055),.006)
        g.box('park',(side*1.376,-2.069,1.734),(.162,.007,.017),.002)
        for z,h in ((1.841,.269),(1.635,.103)):
            g.box('chrome',(side*1.378,-1.866,z),(.19,.02,h),.009)
        g.wire('black',.008,[(side*.908,-1.51,2.212),(side*.927,-.781,2.201),(side*.966,-.676,2.125)])
        g.wire('ivory',.012,[(side*.929,-1.568,2.211),(side*.937,-.729,2.211)])
    # Roof marker lamps and a sprung radio antenna.
    for i in (-.78,-.171,0,.171,.78):
        g.box('black',(i,-1.497,2.302),(.089,.157,.037),.016)
        g.box('marker',(i,-1.536,2.329),(.073,.094,.038),.01)
    g.post('black',-.667,-1.089,2.299,2.377,.055)
    g.round('black',(-.667,-1.089,2.34),(-.654,-.983,2.765),.006,8,.0028)
    g.box('graphite',(0,-2.251,1.492),(1.847,.138,.063),.017)
    for i in range(-33,34):
        if abs(i)>5:g.box('shadow',(i*.026,-2.271,1.526),(.012,.06,.01))
    nose_detail(g,rolling)
    panel_finish(g,nose,rolling)

def nose_detail(g,rolling):
    # Upper bridge, satin bumper and polished grille surround.
    g.box('graphite',(0,-3.477,.872),(1.891,.13,.772),.052)
    g.box('ivory',(0,-3.478,1.317),(1.88,.139,.146),.051)
    g.box('navy',(0,-3.551,1.311),(1.427,.012,.096),.004)
    g.tag('EMERGENCY  MEDICAL  SERVICE','linen',(0,-3.561,1.314),1.163,.061,tracking=1.12)
    g.box('chrome',(0,-3.534,.963),(1.216,.135,.594),.042)
    g.box('shadow',(0,-3.59,.96),(1.115,.068,.512),.029)
    for i in range(-22,23):g.box('iron',(i*.024,-3.634,.955),(.01,.02,.479),.001)
    for i in range(5):
        z=.77+i*.092
        g.box('chrome',(0,-3.655,z),(1.146,.066,.039),.01)
        g.box('steel',(0,-3.689,z-.007),(1.082,.009,.012),.002)
    g.box('graphite',(0,-3.693,.96),(.262,.052,.13),.023)
    g.box('chrome',(0,-3.723,.962),(.201,.013,.023),.004)
    g.box('chrome',(0,-3.723,.962),(.023,.013,.086),.004)
    g.box('black',(0,-3.483,.557),(2.023,.326,.309),.06)
    g.box('chrome',(0,-3.536,.57),(2.044,.316,.258),.062)
    g.box('graphite',(0,-3.48,.372),(1.91,.183,.157),.036)
    g.box('shadow',(0,-3.69,.532),(1.345,.055,.146),.023)
    g.box('seal',(0,-3.691,.669),(1.992,.048,.04),.011)
    for m in range(13):g.box('steel',((m-6)*.09,-3.718,.529),(.009,.029,.134),.003)
    for side in BOTH:
        x=.796*side
        g.box('seal',(x,-3.506,.984),(.402,.166,.575),.037)
        g.box('chrome',(x,-3.572,1.046),(.364,.084,.387),.027)
        g.box('lens-white',(x,-3.61,1.063),(.335,.028,.29),.012)
        for i in range(-2,3):g.box('steel',(x+i*.06,-3.628,1.064),(.007,.012,.263))
        for j,offset in enumerate((-.556,.536)):
            x0=x+side*.116*offset
            g.round('chrome',(x0,-3.61,1.067),(x0,-3.648,1.067),.078,24,.071)
            g.round('pewter',(x0,-3.648,1.067),(x0,-3.661,1.067),.066,24,.059)
            g.round('lamp',(x0,-3.662,1.067),(x0,-3.665,1.067),.046,24,.051)
            if rolling and not j:
                g.spot('Low beam',(x0,-3.716,1.043),(x0*1.7,-13.,-.98),DAY,949,.049,1.08,.68)
        g.box('park',(x,-3.634,.957),(.312,.02,.015),.005)
        g.box('reflector',(x,-3.563,.792),(.353,.09,.104),.013)
        g.box('park',(x,-3.61,.819),(.317,.008,.023),.002)
        g.box('seal',(x,-3.693,.529),(.212,.049,.139),.015)
        g.box('lamp',(x,-3.721,.538),(.115,.012,.028),.005)
        for z in (.482,.558):
            g.box('chrome',(side*.438,-3.718,z),(.166,.034,.043),.008)
            for i in range(8):g.box('black',(side*.438+(i-3.5)*.018,-3.736,z),(.012,.003,.031))
    g.box('black',(0,-3.737,.51),(.361,.052,.189),.012)
    g.box('gold',(0,-3.763,.51),(.316,.009,.154),.003)
    g.box('linen',(0,-3.772,.511),(.285,.009,.133),.003)
    g.tag('E  2077','letter',(0,-3.781,.51),.252,.063,font='DIN Condensed Bold')
    for x in (-.124,.124):
        for z in (.568,.451):g.round('chrome',(x,-3.774,z),(x,-3.782,z),.006,8)


def emblem(g,origin,radius):
    # Six interlocking arms with a plain staff, applied as a transfer.
    with g.at(origin):
        poly=[]
        for j in range(6):
            a=j*pi/3
            for angle,r in ((a-.258,1.),(a+.258,1.),(a+pi/6,.506)):
                poly.append((r*sin(angle),r*cos(angle)))
        for d,mat,rad in [(-.009,'navy',1.021),(-.01,'linen',.987),(-.011,'badge',.927)]:
            g.glasspane(mat,[(rad*x*radius,d,rad*z*radius) for x,z in poly])
        g.box('ivory',(0,-.014,0),(.053*radius,.003,1.434*radius))
        g.wire('linen',.032*radius,[(.179*radius*sin(i/5.),-.02,(.534-i*.028)*radius) for i in range(39)],1)
        g.round('linen',(0,-.019,.706*radius),(0,-.02,.706*radius),.071*radius,15)

def strobe(g,pos,w,h,bank='A',kind='red',angle=0,emit=0):
    with g.at(pos,angle):
        g.box('seal',(0,-.009,0),(w+.046,.043,h+.046),.017)
        g.box('alloy',(0,-.027,0),(w+.03,.035,h+.027),.012)
        g.box('lens-red' if kind=='red' else 'lens-white',(0,-.051,0),(w,.052,h),.013)
        color=kind+bank
        g.box('pulse'+color,(0,-.073,0),(w-.014,.016,h-.015),.006)
        n=round(w/.037)
        for u in range(n):
            for v in BOTH:
                g.box('pixel'+color,((u+.5-n/2)*((w-.04)/n),-.084,v*h*.17),((w-.04)/n*.69,.007,h*.23),.002)
        for sign in BOTH:
            g.round('chrome',(sign*(w*.5+.006),-.047,0),(sign*(w*.5+.006),-.05,0),.0046,8)
        if emit:
            lamp=g.lamp('Warning bank '+bank,(0,-.113,0),(0,-3.,-1.41),FIRE if kind=='red' else DAY,emit,w*.96,h*.84,2.98)
            lamp['peak']=emit;lamp['bank']=bank
def grab(g,q,za,zb):
    for z in (za,zb):
        g.box('alloy',(q,-.022,z),(.058,.041,.092),.008)
        g.round('chrome',(q,-.04,z),(q,-.067,z),.015)
        for dz in (-.03,.03):
            g.round('seal',(q,-.043,z+dz),(q,-.046,z+dz),.0048,8)
    g.post('chrome',q,-.069,za-.021,zb+.021,.014,12)
def bay_hatch(g,y,width,zlo,zhi,handle=1,hinges=True):
    for z in (zlo,zhi):g.box('seal',(y,-.004,z),(width,.007,.007))
    for s in BOTH:
        x=y+s*width*.5
        g.box('seal',(x,-.004,(zlo+zhi)*.5),(.009,.007,zhi-zlo))
        if hinges and s!=handle:
            for z in (zlo+.117,zhi-.127):
                g.box('steel',(x,-.013,z),(.016,.023,.107),.003)
                g.post('alloy',x,-.027,z-.048,z+.047,.01,8)
                g.post('chrome',x,-.027,z-.004,z+.03,.011,8)
    if not handle:return
    x=y+handle*(width*.5-.109);z=min(zhi-.16,zlo+.271)
    g.box('black',(x,-.01,z),(.16,.048,.145),.019)
    g.box('chrome',(x,-.027,z),(.139,.032,.128),.013)
    g.box('graphite',(x,-.049,z),(.112,.02,.094),.009)
    g.box('alloy',(x,-.059,z+.013),(.098,.014,.049),.005)
    g.round('chrome',(x,-.066,z-.022),(x,-.074,z-.022),.009,9)
def module(g,running):
    y0=-.596;y1=3.765;w=1.208
    cy=(y0+y1)/2
    g.box('ivory',(0,cy,2.035),(2*w,y1-y0,2.129),.076)
    for ya,yb in ((y0,REAR-.565),(REAR+.565,y1)):
        g.box('ivory',(0,(ya+yb)*.5,.779),(2*w,yb-ya,.662),.034)
    # Rear arch opening, rolled steel flange and bonded upper rail.
    for side in BOTH:
        g.glasspane('ivory',[(side*w,y,z) for _,y,z in halfcircle(0,REAR,R,.555,32)]+[(side*w,REAR-.565,R),(side*w,REAR-.565,1.075),(side*w,REAR+.565,1.075),(side*w,REAR+.565,R)])
        rim(g,side*1.204,REAR,R,.53,.101,'chrome',side*.041)
        rim(g,side*1.232,REAR,R,.511,.016,'seal',side*.016)
        g.box('rubber',(side*1.013,REAR+.528,.258),(.411,.036,.329),.012)
        g.box('alloy',(side*1.013,REAR+.547,.129),(.389,.016,.052),.009)
        g.box('ivory',(side*1.136,cy,3.112),(.102,y1-y0-.15,.042),.016)
        # Local +x runs from cab to tail on the passenger side.
        with g.at((side*w,cy,0),side*pi/2):
            for mat,z,h in [('navy',1.319,.136),('gold',1.411,.019),('red',1.709,.532),('gold',2.026,.022)]:
                g.box(mat,(0,-.001,z),(4.24,.0038,h))
            g.box('alloy',(0,-.006,2.716),(4.228,.026,.043),.007)
            g.box('alloy',(0,-.009,3.032),(4.237,.026,.039),.007)
            for d in BOTH:
                g.box('pewter',(d*2.117,-.007,1.745),(.049,.018,2.522),.004)
                g.box('chrome',(d*2.134,-.009,1.743),(.011,.014,2.489),.003)
            g.tag('AMBULANCE','letter',(0,-.011,2.375),3.591,.349,font='Arial Black',tracking=1.03)
            g.tag('CITY  RESCUE','ivory',(-side*1.048,-.012,1.724),1.278,.163,font='DIN Alternate Bold',tracking=1.18)
            g.tag('E M E R G E N C Y     •     9 1 1','ivory',(side*1.107,-.013,1.718),1.312,.123,font='Arial Narrow Bold')
            emblem(g,(0,-.007,1.724),.33)
            bay_hatch(g,-1.576*side,.93,.527,2.647,side)
            bay_hatch(g,-.578*side,1.005,.527,2.647,side)
            bay_hatch(g,1.522*side,.996,.519,1.116,-side)
            bay_hatch(g,1.522*side,.996,1.17,2.646,-side)
            grab(g,side*1.995,1.07,2.09)
            for zz in range(8):
                g.box('seal',(-1.596*side,-.008,.97+zz*.021),(.584,.024,.016),.003)
                g.box('steel',(-1.596*side,-.019,.978+zz*.021),(.583,.022,.006))
            for a,b in [(-2.078,-.19),(.993,2.071)]:
                for mat,z,h in [('alloy',.495,.072),('navy',.627,.064)]:
                    g.box(mat,(side*(a+b)*.5,-.005,z),(b-a,.021,h),.005)
                for j in range(11):
                    g.round('chrome',(side*(a+(j+.5)*(b-a)/11),-.016,.494),(side*(a+(j+.5)*(b-a)/11),-.026,.494),.008,7)
            for loc in (-1.89,1.89):
                g.box('black',(loc,-.024,1.203),(.189,.05,.073),.012)
                g.box('marker',(loc,-.052,1.203),(.156,.022,.048),.007)
                g.box('marker',(loc,-.013,3.052),(.094,.025,.033),.008)
            for loc,bank,kind,power in [(-1.796,'A','red',145),(-.884,'A','ice',0),(.002,'B','red',0),(.906,'A','ice',0),(1.838,'B','red',148)]:
                strobe(g,(loc,0,2.871),.325,.139,bank,kind,emit=power if running else 0)
            for i in range(7):
                for z in (.57,1.133,2.682):
                    g.round('alloy',(-2+i*.65,-.004,z),(-2+i*.65,-.009,z),.0067,6)
    # High brow and aerodynamic cap.
    g.box('steel',(0,y0-.013,2.769),(2.29,.023,.531),.011)
    g.box('ivory',(0,y0-.05,2.734),(2.318,.102,.579),.048)
    g.box('navy',(0,y0-.111,2.657),(2.16,.021,.251),.009)
    g.tag('AMBULANCE','ivory',(0,y0-.125,2.662),1.934,.166,font='Arial Black',tracking=1.112)
    for i in (-1.09,-.184,0,.184,1.09):
        g.box('seal',(i,y0-.08,3.057),(.119,.069,.064),.026)
        g.box('marker',(i,y0-.117,3.059),(.09,.025,.04),.009)
    for side,bank in zip(BOTH,'AB'):
        strobe(g,(side*.902,y0-.12,2.914),.34,.155,bank,'red',emit=292 if running else 0)
        strobe(g,(side*.512,y0-.12,2.914),.291,.155,bank,'ice',emit=68 if running else 0)
        strobe(g,(side*.167,y0-.12,2.914),.273,.155,bank,'red')
        strobe(g,(side*.369,-3.684,.951),.259,.097,bank,'red',emit=80 if running else 0)
        strobe(g,(side*1.05,-2.427,1.215),.194,.082,bank,'red',side*pi/2,emit=47 if running else 0)
        g.box('steel',(side*1.162,-.622,1.735),(.046,.049,2.511),.011)
        grab(g,side*1.098,1.58,2.347)
        g.box('red',(side*1.119,-.608,1.713),(.129,.032,.535),.008)
        g.box('navy',(side*1.119,-.608,1.32),(.129,.032,.135),.007)
        g.box('marker',(side*1.133,-.639,.693),(.129,.021,.04),.006)
        for y,z in ((-.612,2.19),(3.772,2.39)):
            g.round('chrome',(side*1.12,y,z),(side*1.12,y-.015,z),.013,8)
    # Roof baffles, HVAC, aerials and rails.
    g.box('ivory',(0,.415,3.171),(1.324,.721,.162),.067)
    for j in range(13):
        g.box('seal',(-.499+j*.083,.439,3.253),(.036,.349,.017),.005)
    for j in range(3):
        g.box('chrome',(0,1.478+j*.74,3.11),(2.145,.023,.033),.009)
    for side in BOTH:
        g.post('graphite',side*.913,3.182,3.091,3.169,.026)
        g.round('iron',(side*.913,3.182,3.169),(side*.93,3.213,3.406),.003,6,.001)
    # Chevron safety film, rear stop clusters and an inset step.
    with g.at((0,y1,0),pi):
        for k in range(7):
            for side in BOTH:
                z=.475+k*.278
                g.glasspane('red' if k%2==0 else 'gold',[(0,-.009,z+.42),(side*.891,-.009,z),(side*.891,-.009,z+.272),(0,-.009,z+.692)])
        for side,bank in zip(BOTH,'BA'):
            bay_hatch(g,side*.434,.846,.542,2.691,-side)
            g.box('seal',(side*.437,-.042,2.211),(.656,.063,.66),.024)
            g.box('glass',(side*.437,-.081,2.211),(.547,.038,.55),.017)
            strobe(g,(side*.878,-.037,2.864),.374,.146,bank,'red')
            for j in range(3):
                g.box('tail',(side*1.035,-.041,.886+.147*j),(.197,.061,.113),.012)
        g.tag('MEDIC 07','navy',(0,-.016,2.864),.861,.165)
        g.box('iron',(0,-.071,.342),(2.311,.346,.142),.034)
        g.box('alloy',(0,-.096,.423),(2.294,.375,.034),.012)

def frame_rails(g):
    # Ladder frame, fuel saddle, suspension and sprung leaf packs.
    g.box('shadow',(0,.017,.548),(1.605,6.659,.283),.024)
    for side in BOTH:
        g.box('iron',(side*.528,.04,.425),(.104,6.696,.192),.019)
        g.box('steel',(side*.784,.088,.394),(.351,1.438,.269),.056)
        for y in (FRONT,REAR):
            g.round('graphite',(side*.435,y-.106,.412),(side*.882,y-.106,.412),.096,24)
            for m in range(5):
                g.box('iron',(side*.669,y,.289+m*.013),(.067,1.08+m*.116,.011))
            g.round('steel',(side*.65,y-.131,.284),(side*.66,y-.475,.531),.035,10)
            for q in (.82,1.005):
                g.wire('shadow',.025,halfcircle(side*q,y,.442,.492),1)
    for y in (FRONT,REAR):
        g.round('black',(-.89,y,.425),(.89,y,.425),.089,24)
        g.round('iron',(-.22,y,.401),(.22,y,.401),.144,24,.149)
    g.round('iron',(.789,2.19,.371),(.836,3.747,.279),.063,16)
    g.round('chrome',(.836,3.573,.289),(.836,3.809,.269),.071,24)
    g.round('shadow',(.836,3.798,.271),(.836,3.815,.27),.056,24)


def wipers(mat,body,shot):
    # Hinges lie in the raked plane of the windshield.
    for sign in BOTH:
        anchor=move('Wiper pivot',body)
        anchor.location=(-.335+.397*sign,-2.221,1.534)
        anchor.rotation_euler.x=-math.atan(.838)
        arm=move('Spring linkage',anchor)
        g=Rig(mat)
        g.round('seal',(0,0,0),(0,-.033,0),.036,16)
        g.round('zinc',(0,-.033,0),(0,-.037,0),.017,8)
        g.beam('black',(0,-.03,0),(.414,-.042,.046),.026,.023,.004)
        g.beam('iron',(.129,-.034,.022),(.462,-.038,.066),.009,.019,.003)
        g.beam('graphite',(.448,-.039,.069),(.518,-.032,.08),.023,.014,.002)
        g.beam('seal',(.208,-.016,.061),(.809,-.018,.114),.027,.023,.006)
        g.beam('iron',(.211,-.034,.061),(.808,-.032,.114),.015,.018,.003)
        g.parent('Rain sweep',arm)
        for f in range(-1,N[shot]+3):
            action=0. if shot=='bay' else (.48-.48*cos((absolute_frame(f)+5)*pi*2/32))
            key(arm,'rotation_euler',f,(0.,-.024-1.412*action,0.))

def ambulance(mat,shot):
    driving=shot!='bay';end=N[shot]
    road=move('Chassis trajectory')
    body=move('Sprung mass',road)
    g=Rig(mat)
    cab(g,driving)
    module(g,driving)
    frame_rails(g)
    chassis=g.parent('Medic 07',body)
    wipers(mat,body,shot)
    wheelset=[]
    for y in (FRONT,REAR):
        for side in BOTH:
            rear=y==REAR
            hub=move('Contact patch',road)
            hub.location=(side*(1.065 if rear else .931),y,LOADED)
            with g.at(hub.location,pi if side<0 else 0):running_gear.brake(g)
            g.parent('Fixed disc brake',road)
            with g.at((0,0,0),pi if side<0 else 0):
                running_gear.wheel(g,rear,side>0)
            parts=g.parent('Dually' if rear else 'Steer',hub)
            if side>0:running_gear.load_patch(road,hub,parts)
            wheelset.append(hub)
    if driving:
        bulbs=[]
        for bank in 'AB':
            for typ in ['red','ice']:
                for cls,rating in [('pulse',19 if typ=='red' else 9),('pixel',134 if typ=='red' else 74)]:
                    bs=mat[cls+typ+bank].node_tree.nodes.get('Principled BSDF')
                    bulbs.append((bs.inputs['Emission Strength'],rating,bank))
        spots=[x for x in chassis if x.type=='LIGHT' and 'bank' in x]
        for f in range(-1,end+3):
            t=(absolute_frame(f)-1)/FPS
            # Tiny secondary motion from road joints, kept below 1.5 cm.
            j1=sin(1.56+t*2*pi*1.9)
            j2=sin(4*t*2*pi)
            key(road,'location',f,(0.,drive_y(f),0.))
            key(body,'location',f,(0.,0.,.008*j1+.003*j2))
            key(body,'rotation_euler',f,(.0022*sin(7.8*t),.0027*sin(4.55*t),0.))
            for hub in wheelset:
                key(hub,'rotation_euler',f,(V*t/LOADED,0.,0.))
            for socket,rating,bank in bulbs:key(socket,'default_value',f,rating*pulse(absolute_frame(f),bank=='B'))
            for ob in spots:key(ob.data,'energy',f,ob['peak']*pulse(absolute_frame(f),ob['bank']=='B'))
    return road,body


def cabin(g,running):
    g.box('seal',(0,-.731,1.741),(1.908,.112,.903),.022)
    g.box('graphite',(0,-1.127,2.136),(1.781,.733,.049),.016)
    g.box('graphite',(0,-1.958,1.472),(1.835,.418,.118),.038)
    for side in BOTH:
        # In silhouette only. Touring seats, adjustable headrest, belt and mirror.
        x=.496*side
        g.box('black',(x,-1.102,1.51),(.551,.184,.517),.069,rot=(-.142,0,0))
        g.box('fibre',(x,-1.061,1.687),(.486,.204,.227),.046,rot=(-.14,0,0))
        for d in BOTH:g.post('chrome',x+d*.073,-1.04,1.692,1.892,.012,10)
        g.box('fibre',(x,-1.038,1.917),(.343,.181,.264),.067,rot=(-.081,0,0))
        g.beam('webbing',(side*.774,-1.208,1.469),(side*.847,-.779,2.051),.058,.016,.005)
        g.box('seal',(side*.466,-1.52,2.122),(.611,.187,.047),.014,rot=(.171,0,0))
        g.box('tracker',(side*.562,-1.865,1.532),(.073,.047,.012),.004)
    g.box('black',(0.,-1.634,2.043),(.329,.051,.112),.022)
    g.round('iron',(0,-1.622,2.053),(0,-1.49,2.213),.021,9)
    # In a left-hand-drive cab the driver sits at +X.
    with g.at((.499,-1.69,1.501),rot=(-.421,0.,0.)):
        pts=[(.214*u,0,.214*v) for u,v in circle(36)]
        g.closed('graphite',.021,pts)
        g.round('black',(0,-.163,0),(0,.018,0),.083,17)
        for s in BOTH:g.beam('iron',(0,0,0),(s*.207,0,.043),.034,.047)
    g.box('seal',(.503,-1.898,1.521),(.479,.197,.143),.034)
    g.box('black',(-.097,-1.832,1.556),(.307,.079,.179),.024,rot=(-.31,0.,0.))
    g.box('dial',(-.097,-1.791,1.556),(.237,.012,.131),.004,rot=(-.311,0.,0.))
    if running:
        g.lamp('Dash spill',(.053,-1.784,1.59),(.396,-1.107,1.887),(.171,.422,.531),1.33,.29,.126)


def panel_finish(g,nose,rolling):
    """A weathered seam, corner lamp and flecks of water on the front quarters."""
    rng=Random(10071)
    g.mat['dewdrop']=paint('Panel droplets',(.121,.138,.152),.258,.092,.918)
    g.mat['salt']=paint('Road film',(.153,.141,.112),.079,.49,.17)
    for d in BOTH:
        g.wire('steel',.0034,[(d*(w+.0005),y,1.036) for y,w,_,_ in nose if -3.437<y<-1.81])
        g.wire('alloy',.0031,[(d*(w+.001),y,1.043) for y,w,_,_ in nose if -3.437<y<-1.81])
        g.wire('graphite',.0035,[(d*.989,-3.429,.706),(d*1.013,-3.309,.703),(d*1.043,-2.98,.701)])
        with g.at((d*1.009,-3.343,.921),-.247*d):
            g.box('seal',(0.,0.,0.),(.067,.157,.241),.023)
            g.box('alloy',(d*.021,.0,.0),(.037,.141,.215),.017)
            g.box('reflector',(d*.034,.0,.0),(.025,.126,.201),.011)
            for j in range(9):
                g.box('park' if j in (3,5) else 'hazard',(d*.046,0.,(j-4)*.022),(.006,.11,.009),.003)
            for sign in BOTH:
                g.round('steel',(d*.042,0.,.091*sign),(d*.051,0.,.091*sign),.008,8)
        g.box('graphite',(d*1.023,-3.523,.584),(.014,.193,.121),.006)
        g.box('black',(d*1.029,-3.519,.582),(.009,.128,.063),.004)
        for q in BOTH:
            g.round('steel',(d*1.014,-3.526+q*.075,.609),(d*1.038,-3.526+q*.075,.609),.012,7)
            g.round('graphite',(d*1.033,-3.526+q*.075,.609),(d*1.039,-3.526+q*.075,.609),.006,7)
        g.box('seal',(d*1.076,-1.73,.304),(.048,.118,.199),.011)
        g.box('zinc',(d*1.102,-1.729,.313),(.018,.107,.139),.007)
        for q in BOTH:
            g.round('iron',(d*1.092,-1.73,.313+.041*q),(d*1.114,-1.73,.313+.041*q),.016,7)
        # Shallow drops distort hard highlights at rim and sill height.
        for j in range(1681 if rolling else 176):
            y=rng.uniform(-3.371,-.769)
            z=.531+.882*(rng.random()**1.381)
            if (y-FRONT)**2+(z-R)**2<.559**2:continue
            row=next(k for k,n in enumerate(nose) if n[0]>y)
            a,b=nose[row-1],nose[row]
            t=(y-a[0])/(b[0]-a[0])
            w=mix(a[1],b[1],t)
            x=w-.008+.008*clamp((z-.528)/.509)
            if z>1.092:x=w-.002
            if 1.142<z<1.316:x=w+.003
            if z>1.325:continue
            r=rng.uniform(.00041,.00262)
            if rng.random()<.068:r*=1.547
            dark=(z<.719 and rng.random()<.31)
            g.round('salt' if dark else 'dewdrop',(d*(x-.0004),y,z),(d*(x+.775*r),y+r*.221,z),r,6,r*.537)
    # Flexible radio lead, towing lugs and the short chin apron below the bumper.
    for d in BOTH:
        g.box('black',(d*.614,-3.547,.302),(.246,.093,.112),.021)
        g.wire('steel',.021,[(d*.566,-3.612,.341),(d*.566,-3.658,.296),(d*.644,-3.658,.293),(d*.669,-3.595,.361)],1)
        g.round('graphite',(d*.612,-3.588,.344),(d*.612,-3.622,.344),.029,8)

