"""The six setups for June and Ada. Build the original camera and light rig
first, then stage each insert in the same world as the two ending films."""
from pathlib import Path
import sys, argparse, os
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
import expose
from photography import key, camera, light, practical
from mathutils import Vector
from math import sin,cos,pi


def retime(scale, offset=0, select=lambda n:True):
    for a in bpy.data.actions:
        if not select(a.name):continue
        for layer in a.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in bag.fcurves:
                        for k in curve.keyframe_points:
                            x,y,u=k.co.x,k.handle_left.x,k.handle_right.x
                            k.co.x=offset+x*scale
                            k.handle_left.x=offset+y*scale
                            k.handle_right.x=offset+u*scale
                        curve.update()


def bedroom(s,name):
    import folds, fabrics
    up=name=='upstairs'
    if up:
        # Lose the signal just after "please". Hold the screen for one second.
        retime(1,78,lambda x:x.startswith(('Mobile ·','Display bounce','Print reveal')))
        retime(1.6,-.6,lambda x:x.startswith(('June’s family','Curtain','Suspended linen','Rainy','Window edge','Street reflection','Side of the window')))
    b=s.objects['June • paper crane']
    folds.paper(b)
    fabrics.room(s)
    if up:
        camera(s,[
            (-9,(-.175,-.191,.139),(-.116,.081,.023),(-.14,.086,.002)),
            (29,(-.149,-.19,.141),(-.104,.077,.024),(-.126,.084,.003)),
            (62,(-.112,-.194,.149),(-.063,.064,.024),(-.077,.07,.032)),
            (91,(-.064,-.178,.161),(-.014,.048,.016),(-.06,.061,.022)),
            (117,(-.018,-.155,.183),(.015,.037,.011),(.029,.037,.01)),
            (151,(.037,-.136,.168),(.032,.03,.011),(.03,.042,.01)),
            (199,(.065,-.118,.144),(.036,.032,.011),(.031,.041,.01))],4.25,57)
    else:
        camera(s,[
            (4,(.078,-.276,.059),(-.074,.112,.032),(-.065,.064,.024)),
            (27,(.069,-.271,.054),(-.077,.127,.046),(-.069,.070,.023)),
            (56,(.053,-.265,.048),(-.102,.149,.117),(-.095,.169,.135)),
            (101,(.039,-.255,.045),(-.112,.165,.143),(-.097,.168,.154))],4.05,62)
    # The bedside practical is soft in the room, with a sharper edge of
    # amber light picking out the thin turned edges of the folds.
    practical(s,'Ceiling return',[(1,.44),(184,.41)])
    practical(s,'Bedside bounce',[(1,.58 if up else .25),(184,.54 if up else .21)])
    practical(s,'Low return from oak',[(1,.31),(184,.25)])
    practical(s,'Lining return',[(1,.73),(184,.75)])
    light(s,'Linen lampshade',(-.26,.186,.18),(-.123,.07,0),.47 if up else .21,(1,.56,.274),.086,.134)
    light(s,'Across the toes',(-.27,.366,.311),(-.08,.196,.117),.66,(1,.48,.189),.065,.15)
    if not up:
        for n in ('Rainy side light','Window edge','Street reflection','Cold edge','Side of the window'):
            practical(s,n,[(9,.64),(35,.71),(53,.58),(78,.19),(97,.15)])
        light(s,'Blue from the landing',(.072,-.164,.334),(-.1,.155,.155),.206,(.668,.78,1),.044,.119)
        light(s,'Nightlight return',(-.178,-.11,.231),(-.092,.178,.152),.108,(1,.623,.323),.072,.053)
        # A car on the street passes June's room without stopping.
        beam=light(s,'Window passing',(.14,.117,.083),(-.09,.164,.137),.31,(.698,.834,1),.122,.036)
        lamp=s.objects[beam.name]
        for f,y,w in [(6,.155,.06),(19,.11,.11),(42,.006,.334),(58,-.068,.517),(78,-.123,.065),(96,-.16,.02)]:
            xyz=Vector((.157,y,.18-.0013*f))
            key(lamp,'location',f,xyz)
            key(lamp,'rotation_euler',f,(Vector((-.1,.176,.133))-xyz).to_track_quat('-Z','Y').to_euler())
            key(beam,'energy',f,w)


original=expose.prepare
def scene(opts,name,stage,start,length):
    s,source=original(opts,name,stage,start,length)
    if stage.startswith('june-'):bedroom(s,name)
    elif name=='heard':
        import portrait
        portrait.sit(s,retime)
    elif name=='breath':
        import bedside
        bedside.ward(s,retime)
    elif name in ('two-blocks','ten-minutes'):
        import weather
        weather.rain(s,name,retime)
    else:raise ValueError(name)
    s.frame_set(start)
    return s,source


if __name__=='__main__':
    expose.prepare=scene
    p=argparse.ArgumentParser()
    p.add_argument('roll',nargs='+',choices=list(expose.ROLLS))
    p.add_argument('--out',type=Path,default=expose.ROOT/'negative')
    p.add_argument('--stages',type=Path,default=expose.ROOT/'Originals')
    p.add_argument('--width',type=int,default=2560)
    p.add_argument('--samples',type=int,default=40)
    p.add_argument('--frames',type=int,nargs='+')
    p.add_argument('--proofs',action='store_true')
    p.add_argument('--save',action='store_true')
    p.add_argument('--cpu',action='store_true')
    opts=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    for name in opts.roll:expose.expose(opts,name)
