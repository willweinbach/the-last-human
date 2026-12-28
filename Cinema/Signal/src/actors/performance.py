"""Camera and performance marks. All angles in degrees."""
from math import sin,pi
from mathutils import Vector as V
from optics import point as S,smooth

# mm, span, angle, height, center, eye line, stop
MOVE={
'ada-birth':(64, (5.75,3.72),(35,6),(-4,4),(.38,.115),(-.37,-.18),1.22),
'atlas-birth':(82,(3.95,5.77),(-17,9),(8,-6),(-.08,.04),(-.28,-.35),1.58),
'eve-birth':(72,(5.16,3.5),(-45,-18),(6,-1),(-.21,-.14),(-.29,-.27),1.36),
'ada-plan':(102,(3.7,2.72),(-52,-28),(12,1),(.23,.14),(-.18,-.144),1.72),
'atlas-plan':(125,(2.51,1.94),(19,-3),(-12,-4),(.155,.015),(-.14,-.042),2.25),
'eve-plan':(96,(3.03,3.86),(19,42),(-2,8),(-.11,-.28),(-.16,-.24),1.8),
'eve-final':(110,(3.07,1.61),(-24,2),(8,.5),(-.136,.015),(-.16,-.062),1.54),
}

def animate(name,t,actor,room,camera,cam):
    mm,w,az,el,dx,dz,stop=MOVE[name]
    f=.68*t+.32*smooth(t)
    a=lambda v:v[0]+f*(v[1]-v[0])
    beat=.14+.28*(.5+.5*sin(t*11))+.31*sin(5*t)**8
    lit=1.
    level=1.
    if name.endswith('-birth'):
        engage=S(t,.113,.714)
        orient=S(t,.56,.958)
        shift=S(t,.52,.592)
        cross=S(t,.75,.83)
        yaw={'Ada':-9+13*orient,'Atlas':8-11*orient,'Eve':11-17*orient}[actor.actor]
        pitch=11.5-13*engage+1.3*orient
        roll=(1-orient)*(-4 if actor.actor=='Eve' else 1)
        gaze=-8+18*shift-9*cross
        look=-6+10*S(t,.45,.58)-3*cross
        blink=1-S(t,.26,.46)
        lit=S(t,.22,.465)*(.84+.39*sin(pi*S(t,.32,.63)))
        iris=1.25-.5*S(t,.31,.56)+.15*orient
        if actor.actor=='Atlas':
            # Atlas registers the lens, then looks across the test cell.
            gaze=4-8*S(t,.39,.46)+7*S(t,.68,.78)
            look=1.5+2*S(t,.28,.46)-2.2*orient
            pitch=9.5-12*S(t,.15,.59)+2.15*orient
            blink=1-S(t,.22,.4)
            iris=1.11-.46*S(t,.27,.47)+.05*orient
        elif actor.actor=='Eve':
            # Eve follows the retreating arm before looking up at the glass.
            blink=1-S(t,.24,.49)+.27*(S(t,.52,.583)-S(t,.585,.72))
            gaze=6+4*S(t,.374,.49)-15*S(t,.59,.697)+6*S(t,.823,.94)
            look=-4.5+6*S(t,.36,.59)+2*S(t,.65,.77)-3*S(t,.835,.92)
            pitch=10.8-10.6*S(t,.16,.586)-3.4*S(t,.65,.938)
            iris=.87+.41*S(t,.29,.525)-.31*S(t,.71,.9)
    elif name=='ada-plan':
        yaw=5-17*S(t,.11,.76)
        pitch=6-8*S(t,.17,.89)
        roll=3.5-2*t
        gaze=7-12*S(t,.225,.293)-3*S(t,.66,.767)
        look=-7+8*S(t,.18,.276)
        blink=.88*(S(t,.474,.513)-S(t,.519,.596))
        iris=.95+.19*S(t,.12,.28)-.3*S(t,.42,.78)
    elif name=='atlas-plan':
        yaw=-7+11*S(t,.13,.53)-3*t
        pitch=-4+6*t
        roll=.95*sin(t*2)
        gaze=-6+12*S(t,.26,.325)-7*S(t,.79,.9)
        look=3-7*S(t,.13,.22)+5*S(t,.75,.85)
        blink=.06+.115*S(t,.35,.76)
        iris=.86-.26*S(t,.22,.53)
    elif name=='eve-plan':
        yaw=-3+19*S(t,.24,.82)
        roll=-3.9+6*S(t,.19,.67)
        pitch=3-8*S(t,.26,.84)
        gaze=-8+22*S(t,.22,.29)-7*S(t,.64,.744)
        look=1+6*S(t,.22,.29)-3*S(t,.53,.65)
        blink=S(t,.10,.14)-S(t,.151,.22)
        iris=.78+.32*S(t,.13,.3)-.23*S(t,.55,.81)
    else:
        dip=S(t,.278,.43)-S(t,.546,.685)
        fade=1-S(t,.837,.997)
        yaw=3-7*S(t,.065,.68)+5*S(t,.65,1)
        pitch=1.3+4.5*dip-1.1*S(t,.516,.88)
        roll=-4.4+4.6*S(t,.56,.935)
        gaze=-8+12*S(t,.082,.149)-8*S(t,.341,.443)+5.2*S(t,.592,.654)
        look=1-8*dip+2*S(t,.524,.62)-1*S(t,.676,.728)
        blink=.89*dip+.09*sin(pi*t)
        iris=1.08-.31*dip+.20*S(t,.52,.76)
        level=fade**2*(1-.43*dip)
        lit=fade**2*(1-.996*dip)*(.91+.31*S(t,.548,.687))
        beat=.11+.33*(1-dip)
    matrix=actor.look(yaw,pitch,roll,gaze,look,blink,lit,iris,t)
    room.expose(t,level,beat)
    near=1 if a(az)>yaw else -1
    focus=matrix@V((near*actor.eye_x,-.176,actor.eye_z))
    aim=matrix.translation
    camera(cam,focus,mm,a(w),a(az),a(el),a(dx)+.86*aim.x,a(dz)+.81*aim.z,stop)
