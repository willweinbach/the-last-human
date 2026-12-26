"""Exterior LED fixtures. The mechanical case, optic and luminous surfaces are independent."""
from .forming import *
from .surfaces import GOLD,ICE,WHITE

def prismatic(g,w,h,mat):
    # Silicone bedding, narrow protective rim and the crowned face of the diffuser.
    gasket(g,'rubber',w,h,.014,.008,.008)
    draw(g,mat,[(.003,w-.013,h-.013,.012),(.009,w-.015,h-.015,.011),
                (.013,w-.023,h-.023,.009),(.015,w-.043,h-.037,.007)],5)

def pack(g,x,y,z,warm=False,power=96,offset=0):
    with g.at((x,y,z)):
        if offset>0:
            # The casting is spaced off the façade on a sealed junction box.
            draw(g,'iron',[(-offset-.004,.212,.164,.014),(-offset+.012,.211,.163,.016),
                          (-.014,.194,.151,.012),(-.007,.193,.151,.012)])
            draw(g,'rubber',[(-offset-.003,.221,.169,.014),(-offset+.004,.221,.169,.014)])
            for sign in BOTH:
                g.box('steel',(sign*.094,offset*.5,.008),(.016,offset,.065),.002)
        draw(g,'black',[(-.011,.253,.181,.021),(.014,.253,.181,.021)])
        draw(g,'graphite',[(.009,.246,.177,.021),(.045,.246,.177,.021),
                           (.102,.201,.147,.027),(.184,.177,.111,.033)])
        for j in BOTH:
            tamper(g,(j*.103,-.046,.04),.008,.36*j)
            g.round('iron',(j*.191,-.16,.036),(j*.22,-.16,.036),.042,16)
            g.round('zinc',(j*.218,-.16,.036),(j*.227,-.16,.036),.024,12)
            g.round('black',(j*.226,-.16,.036),(j*.232,-.16,.036),.012,6)
        with g.at((0,-.235,.015),rot=(pi/2-.31,0,0)):
            # The die casting flares outward into the lens rim.
            draw(g,'powder',[(-.083,.286,.151,.04),(-.068,.341,.175,.035),
                             (-.015,.419,.234,.035),(.026,.434,.242,.031),
                             (.037,.429,.235,.031),(.049,.419,.228,.027)])
            for n in range(13):
                x=(n-6)*.027
                h=.095-abs(n-6)*.0041
                with g.at((x,0,0)):
                    draw(g,'iron',[(-h-.018,.008,.137,.003),(-h,.012,.17,.005),
                                   (-.041,.014,.201,.005),(-.018,.014,.213,.005)],3)
            with g.at((0,-.049,0)):prismatic(g,.391,.198,'honey' if warm else 'iceCell')
            for u in BOTH:
                for v in BOTH:tamper(g,(u*.195,-.05,v*.093),.005,u*v)
        g.lamp('Shielded wall pack',(0,-.294,-.106),(0,-1.94,-4),GOLD if warm else ICE,power,.381,.172,2.36)

def canopy(g,x):
    with g.at((x,-2.724,4.028),rot=(pi/2,0,0)):
        draw(g,'graphite',[(-.026,1.638,.157,.039),(-.01,1.681,.208,.042),
                           (.023,1.705,.21,.036),(.039,1.69,.196,.032)])
        with g.at((0,-.038,0)):
            prismatic(g,1.641,.168,'milk')
        for sign in BOTH:
            with g.at((.831*sign,-.021,0)):
                draw(g,'alum',[(-.044,.035,.173,.015),(-.013,.044,.213,.02),
                               (.024,.044,.195,.02),(.037,.038,.142,.016)])
                tamper(g,(0,-.038,0),.005)
            for k in range(4):
                # Spring catches fold under the seal on each side.
                with g.at(((k-1.5)*.425,0,sign*.1)):
                    profile=[(.013,-.02),(.013,.025),(-.012,.044),(-.032,.044)]
                    for u in (-.015,.015):
                        g.wire('steel',.0027,[(u,-v,sign*w) for w,v in profile],1)
                    g.box('zinc',(0,-.043,-sign*.022),(.032,.005,.021),.002)
        g.lamp('Canopy',(0,-.078,0),(0,-3.971,-.27),WHITE,107,1.622,.141,2.57)

def cobra(g,h,warm,power):
    # Rounded adapter collar between the hollow tubular arm and the casting.
    with g.at((.938,0,h+.03),pi/2):
        turn(g,'iron',[(0,.048),(.064,.065),(.202,.061),(.248,.05)],24)
        for side in BOTH:
            g.round('zinc',(side*.057,-.153,0),(side*.067,-.153,0),.012,6)
    with g.at((1.472,0,h+.031),rot=(pi/2,0,0)):
        draw(g,'graphite',[(-.082,.502,.227,.078),(-.075,.621,.313,.107),
                           (-.041,.706,.397,.116),(-.003,.759,.434,.12),
                           (.036,.767,.445,.116),(.049,.762,.441,.113)])
        for k in range(17):
            x=(k-8)*.04
            end=.33-.121*(x/.32)**4
            with g.at((x,0,0)):
                draw(g,'powder',[(-.103,.008,end-.101,.003),(-.092,.011,end-.059,.005),
                                 (-.036,.016,end,.007),(-.012,.016,end+.033,.007)],3)
        draw(g,'iron',[(.049,.764,.441,.112),(.058,.762,.44,.111),
                       (.067,.751,.431,.107),(.076,.714,.4,.091)])
        with g.at((-.276,-.076,0)):
            draw(g,'powder',[(0,.093,.253,.031),(.006,.089,.251,.031),(.013,.082,.239,.027)])
            for s in BOTH:tamper(g,(0,-.013,s*.091),.006,s*.29)
        for j in range(2):
            with g.at((.049,-.076,(-1 if j==0 else 1)*.088)):
                prismatic(g,.548,.164,'honey' if warm else 'iceCell')
        for i in BOTH:
            for j in BOTH:tamper(g,(.049+i*.263,-.076,.176*j),.006,i*.65)
        g.lamp('Gate apron',(.05,-.128,0),(1.738,-h,0),
               GOLD if warm else ICE,power,.542,.326,2.519)

