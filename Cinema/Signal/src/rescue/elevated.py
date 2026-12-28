"""An early train crossing in the deep background while the ambulance gains."""
from unit import *

BRIDGE=(0.,75.73,6.94)
ANGLE=.051


def rails(g):
    with g.at(BRIDGE,ANGLE):
        for j in range(-24,25):
            g.box('graphite',(j*.908,0.,.223),(.169,2.363,.098))
        for side in BOTH:
            g.box('iron',(0.,side*.718,.288),(49.1,.105,.101))
            g.box('steel',(0.,side*.718,.341),(49.1,.064,.032))
            g.box('iron',(0.,side*1.194,.511),(49.1,.083,.068))
            x=side*11.84+.614
            # Short enclosed station portals either side of the avenue.
            g.box('city0',(x+side*4.792,0.,4.671),(9.74,4.932,.57))
            g.box('city1',(x+side*4.801,-2.123,2.623),(9.688,.326,4.554))
            g.box('glaze0',(x+side*4.801,-2.301,2.721),(9.64,.084,2.044))
            g.box('iron',(x+side*4.801,-2.507,4.721),(9.745,.181,.256))
            g.box('windoww2',(x+side*4.801,-2.421,4.431),(9.688,.083,.084))
            for j in range(7):
                g.box('steel',(x+side*j*1.58,-2.417,2.898),(.181,.32,3.397))


def car(g,lead):
    # Silhouette and window rhythm survive the haze at a hundred meters.
    g.box('city0',(0,0,.785),(14.16,2.166,.342),.041)
    g.box('city4',(0,0,2.266),(14.532,2.577,2.793),.126)
    g.box('city3',(0,0,3.658),(14.53,2.551,.251),.119)
    g.box('iron',(0,0,3.834),(13.35,2.158,.191),.044)
    for j in (-4.56,3.724):
        g.box('zinc',(j,0,3.976),(2.296,1.776,.211),.061)
    for s in BOTH:
        g.box('iron',(0.,s*1.31,2.602),(14.239,.083,1.247),.022)
        g.box('rust',(0.,s*1.314,1.884),(14.093,.084,.136))
        for j in range(4):
            g.box('steel',(0.,s*1.308,1.212+.114*j),(14.221,.116,.054))
        for j in range(12):
            x=(j-5.5)*1.144
            if j in (0,4,7,11):
                g.box('graphite',(x,s*1.332,2.013),(1.082,.086,2.146),.024)
                for d in BOTH:
                    g.box('windoww1',(x+d*.241,s*1.388,2.544),(.361,.033,.833),.022)
            else:
                g.box('windown2' if j%3 else 'windoww3',(x,s*1.368,2.591),(.988,.071,.948),.018)
                g.box('iron',(x,s*1.408,2.577),(.037,.054,.915))
        for j in BOTH:
            axle=s*5.244+j*.684
            g.round('graphite',(axle,-.872,.678),(axle,.872,.678),.327,18)
    g.box('black',(7.264,0.,2.723),(.154,2.396,1.453),.064)
    g.box('emit-amber' if lead else 'iron',(7.353,0.,3.18),(.035,.946,.188))
    for s in BOTH:
        g.box('glaze1',(7.36,s*.567,2.692),(.068,.999,.688),.043)
        g.box('emit-warm' if lead else 'lens-red',(7.279,s*.952,1.644),(.133,.282,.159),.034)


def train(mat):
    g=Rig(mat)
    rails(g)
    g.parent('Rail viaduct',None)
    gantry=move('Eastern line')
    gantry.location=BRIDGE
    gantry.rotation_euler.z=ANGLE
    carriage=move('Early train',gantry)
    for k in range(2):
        with g.at((-k*15.011,0.,0.)):
            car(g,not k)
            if k==0:g.box('graphite',(-7.488,0.,2.182),(.58,1.617,2.241))
    g.parent('Train',carriage)
    for f in (-1,N['run-wide']+4):
        key(carriage,'location',f,(-13.112+16.752*(f-1)/FPS,0.,0.))

