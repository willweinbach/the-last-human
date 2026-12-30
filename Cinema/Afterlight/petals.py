"""Animated planting and flowers carried to the memorial. The bent blades,
ribbed petals, shadowed stems and wilted heads are individual surfaces."""
from math import pi,sin,cos,sqrt
from random import Random
from mathutils import Vector as V
from city import Batch
from sets import TAU,mat,obj,mesh,key
import bpy

UP=V((0,0,1))


def leaf_material(name,color,thin):
    m=mat(name,color,.612,wear=(377,.000098,.21))
    t=m.node_tree
    n,l=t.nodes.new,t.links.new
    p=t.nodes['Principled BSDF']
    p.inputs['Specular IOR Level'].default_value=.262
    p.inputs['Sheen Weight'].default_value=.097
    c=n('ShaderNodeTexCoord')
    c.location=(-1410,740)
    v=n('ShaderNodeTexNoise')
    v.location=(-1160,740)
    v.inputs['Scale'].default_value=141.
    v.inputs['Detail'].default_value=4.31
    v.inputs['Distortion'].default_value=.316
    l(c.outputs['Object'],v.inputs[0])
    rib=n('ShaderNodeValToRGB')
    rib.location=(-739,702)
    a,b=rib.color_ramp.elements
    a.position=.222
    a.color=(*(x*.43 for x in color),1)
    b.position=.736
    b.color=(*(x*1.13+.022 for x in color),1)
    l(v.outputs[0],rib.inputs[0])
    l(rib.outputs[0],p.inputs['Base Color'])
    light=n('ShaderNodeBsdfTranslucent')
    light.location=(71,-441)
    l(rib.outputs[0],light.inputs[0])
    two=n('ShaderNodeMixShader')
    two.location=(406,19)
    two.inputs[0].default_value=thin
    l(light.outputs[0],two.inputs[2])
    l(p.outputs[0],two.inputs[1])
    l(two.outputs[0],t.nodes['Material Output'].inputs[0])
    return m


def botany(live):
    green=[(.018,.079,.034),(.113,.224,.046),(.158,.279,.041),(.067,.136,.073)] if live else [
        (.124,.061,.019),(.229,.149,.067),(.316,.202,.103),(.184,.096,.042)]
    leaves=[leaf_material('Bergamot leaves',c,.312 if live else .163) for c in green]
    tones=[(.747,.105,.047),(.899,.485,.078),(.946,.792,.534),(.811,.391,.409)]
    petals=[leaf_material('Petals   /   calendula',c,.428) for c in tones]
    center=[mat('Pollen',tone,.766) for tone in [(.829,.429,.041),(.377,.135,.018),(.168,.041,.011)]]
    return leaves,petals,center


def blade(batch,skin,base,forward,side,normal,tip,cupping,turn,petal=False):
    pts,faces=[],[]
    n=7 if petal else 5
    # True rolled edge and a shallow groove along the midrib. Make the
    # serrations asymmetric so a highlight runs up the curling sepal.
    for i in range(n+1):
        t=i/n
        wide=.014+sin(pi*t)**(.431 if petal else .823)*(.57+.641*t if petal else 1.02-.183*t)
        y=base+forward*t+normal*(tip*t*t)+side*(turn*t*(1-t))
        edge=side*(1-.09*t)+normal*(turn*.31*t*side.length)
        for j,x in enumerate((-1,-.18,0,.18,1)):
            h=cupping*(.82*x*x-.164*(not j%2))
            waviness=.101*cupping*sin(t*18+3*turn)*x
            pts.append(y+edge*(wide*x)+normal*(wide*(h+waviness)))
            if i and j:
                k=len(pts)-1
                faces.append((k-6,k-5,k,k-1))
    batch.add(skin,pts,faces)


def marigold(batch,petals,center,p,normal,r,rng,faded=False):
    u=normal.orthogonal().normalized()
    v=normal.cross(u).normalized()
    col=rng.choice(petals)
    count=rng.randint(11,17)
    for i in range(count):
        theta=i*2.39996+rng.uniform(-.09,.09)
        d=u*cos(theta)+v*sin(theta)
        w=normal.cross(d)
        extent=r*rng.uniform(.76,1.03)
        vector=d*extent+normal*(r*(.113+.35*(i/count)))
        fall=r*rng.uniform(-1.46,-.63) if faded else r*rng.uniform(-.354,.122)
        blade(batch,col,p+r*.047*d,vector,w*(r*.294),normal,fall,r*rng.uniform(.032,.131),rng.uniform(-1,1),True)
    batch.stem(center[1],p-normal*.1*r,p+normal*.152*r,.258*r,.212*r)
    for i in range(17):
        theta=i*2.3999
        d=(u*cos(theta)+v*sin(theta))*(sqrt(i/17)*.22*r)
        q=p+normal*.14*r+d
        batch.stem(rng.choice(center),q,q+normal*(.152-.005*i)*r+d*.18,.0471*r,.038*r)


def scatter(batch,rng,colors,live,watch=False):
    count=23 if watch else (248 if live else 292)
    for i in range(count):
        angle=rng.random()*TAU
        if watch:
            # The dry petals have collected in two seams of the old bench.
            x=rng.choice([-1,1])*rng.uniform(.066,.243)
            y=rng.choice([1.641,1.795])+rng.uniform(-.049,.037)
            if y>1.76 and x>.054:continue
            point=V((-3.22+x,y,.4644))
            length=rng.uniform(.008,.029)
        else:
            u=rng.choice([-1,1])
            point=V((u*rng.uniform(.79,5.143),rng.uniform(-2.82,5.36),.0006))
            length=rng.uniform(.011,.063)
        d=V((cos(angle),sin(angle),0))
        blade(batch,rng.choice(colors),point,d*length,UP.cross(d)*(.117 if not live else .296)*length,
              UP,rng.uniform(.012,.264)*length,length*.098,rng.uniform(-.33,.68),live)


def memorial():
    leaves,petals,center=botany(False)
    field=Batch()
    rng=Random(103)
    scatter(field,rng,petals[1:],True,True)
    for i in range(4):
        x=-3.22-rng.uniform(.132,.181)
        p=V((x,rng.uniform(1.766,1.853),.485))
        tail=p+V((rng.uniform(.123,.215),rng.uniform(.054,.098),-.017))
        field.stem(leaves[1],tail,p,.0019,.0011)
        for j in range(3):
            t=tail.lerp(p,.14+j*.219)
            blade(field,rng.choice(leaves),t,V((-.051,.038,.018)),V((.008,.012,0)),UP,-.021,.004,1.01)
        marigold(field,petals[1:],center,p,V((-.22,-.468,.78)).normalized(),rng.uniform(.019,.031),rng)
    field.done('Marigolds in the crack between two boards')


def beds(s,stage,live):
    # A head of flowers rising in front of the lens is in the same
    # location in the two outcomes. Match phase at the paired cuts.
    leaves,petals,center=botany(live)
    rng=Random(2029)
    loose=Batch()
    scatter(loose,rng,petals[1:]+leaves if live else leaves,live)
    loose.done('From the trees')
    for o in s.objects:
        if o.name.startswith('Planter •') and any(o.name.startswith('Planter • '+str(i)+' •') for i in (0,1,7,8)):
            o.hide_render=True
    offset={'garden':-120,'pair':0,'gift':0,'horizon':222,'line':0,'tap':120}[stage]
    for number,(x,y,w,h) in enumerate([(-2.3,-1.16,2.26,.88),(2.62,-1.2,2.54,.82),
                                      (-4.3,3.8,3.1,1.56),(4.31,3.67,3.28,1.65)]):
        roots=Batch()
        p=V((x,y,.589))
        for i in range(123 if live else 68):
            base=p+V((rng.uniform(-.5,.5)*(w-.28),rng.uniform(-.5,.5)*(h-.24),0))
            angle=rng.uniform(0,TAU)
            outward=V((cos(angle),sin(angle),0))
            height=rng.uniform(.167,.632) if live else rng.uniform(.121,.382)
            stem=UP*height+outward*rng.uniform(.055,.254)
            bend=V((rng.uniform(-.112,.05),rng.uniform(-.04,.052),.048 if live else .113))
            def at(t):return base+t*stem+4*t*(1-t)*bend
            for j in range(5):
                t=j/5
                roots.stem(leaves[0],at(t),at(t+.2),.0031-.002*t,.0027-.002*t)
            for j in range(9):
                a=angle+2.4*j
                t=rng.uniform(.11,.822)
                length=rng.uniform(.071,.182)*(1.24-.72*t)
                d=V((cos(a),sin(a),0))
                reach=d*rng.uniform(.45,1)+UP*rng.uniform(.261,1.17)
                pick=rng.choice(leaves)
                side=UP.cross(d)*length*rng.uniform(.121,.273)
                blade(roots,pick,at(t),reach*length,side,UP,-length*rng.uniform(.16,.76),.023*length,rng.uniform(-1,1))
            if live and i%3==0:
                normal=(outward*rng.random()+V((0,-.346,.632))).normalized()
                marigold(roots,petals,center,at(1),normal,rng.uniform(.025,.054),rng)
            elif not live and i%3==0:
                roots.stem(center[2],at(.982),at(1.04),.0038,.0056)
                for j in range(9):
                    a=TAU*j/9
                    d=V((sin(a),cos(a),0))
                    blade(roots,leaves[0],at(1),d*.02,UP.cross(d)*.006,UP,-.032,.00067,.21)
        # The tips and bases move with different amplitudes. Drive the
        # bend from distance above soil. No translation at the roots.
        for m,(verts,faces) in roots.groups.items():
            plant=mesh('Wind garden   /   '+str(number),verts,faces,m)
            plant.data.polygons.foreach_set('use_smooth',[True]*len(faces))
            plant.shape_key_add(name='At rest')
            gust=plant.shape_key_add(name='Through the gate')
            import numpy as np
            a=np.asarray(verts,dtype='f')
            phase=(a[:,0]*2.126+a[:,1]*.16)
            leverage=np.clip(a[:,2]-.6,0,1)**1.581
            a[:,0]+=(.11 if live else -.15)*leverage*(1+.19*np.cos(phase))
            a[:,1]+=.076*leverage*np.sin(phase)
            a[:,2]-=.0061*leverage
            gust.data.foreach_set('co',a.reshape(-1))
            for f in range(-8,242,8):
                t=f+offset
                key(gust,'value',f,.36+.127*sin(t*.149+number)+.217*sin(t*.043+number*.64))
