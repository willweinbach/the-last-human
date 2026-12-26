"""Forest floor grades into a shallow swale outside the drive. All heights in metres."""
from .fabricate import *
from random import Random

def floor(x,y):
    # Blend graded shoulders into a soft embankment beyond the pavement.
    # Keep the switchyard, its fence and the telecom base on a level bed.
    apron=max(-x-34.,x-38.,y-48.)
    u=min(1.,max(0.,(apron+.8)/10.8))
    slope=u*u*(3-2*u)
    ripple=.58*sin(.384*x+.2*y)+.106*sin(x*1.38-y*.804)+.146*sin(.708*x+.894*y)
    relief=1.681+.71*sin(x*.18+y*.08)+.673*cos(y*.37)+ripple
    ridge=max(y-47.,0.)*(.118+.047*sin(.128*x+.036*y))
    return -.184+slope*(relief+ridge)

def plot(g):
    n=205
    m=131
    v=[]
    f=[]
    for j in range(m):
        for i in range(n):
            x=-129+i*1.083
            y=-18+j*1.091
            v.append((x,y,floor(x,y)))
            a=j*n+i
            if i and j:
                f.append((a-n-1,a-n,a,a-1))
    # Close the skirt beneath the apron to avoid a light leak at grazing angles.
    edge=[*range(n-1),*range(n-1,n*m-1,n),*range(n*m-1,n*(m-1),-1),*range(n*(m-1),0,-n)]
    bottom=len(v)
    v.extend((v[k][0],v[k][1],-3.071) for k in edge)
    for i,k in enumerate(edge):
        j=(i+1)%len(edge)
        f.append((edge[j],k,bottom+i,bottom+j))
    v.append((-6,44,-3.071))
    for i in range(len(edge)):f.append((bottom+(i+1)%len(edge),bottom+i,len(v)-1))
    g.geo('forestfloor',v,f)
    ground=g.flush('Watershed · bank and swale')[0]
    for poly in ground.data.polygons[:(m-1)*(n-1)]:poly.use_smooth=True
    crowns(g)

def crowns(g):
    """Three crown forms. Alternating leathery pinnae define the silhouette."""
    rng=Random(8534)
    for idx in range(3):
        for j in range(16):
            a=2.398*j+rng.uniform(-.43,.43)
            ray=Vector((cos(a),sin(a),0))
            side=Vector((-ray.y,ray.x,0))
            h=rng.uniform(.62,1.08)
            opened=(j+1)/16.
            stem=ray*h*(.21+.654*opened)
            def point(t):return stem*t**1.521+Vector((0,0,h*(t-.82*opened*t*t)))
            v=[]
            f=[]
            for i in range(14):
                t=i/14
                u=(i+1)/14
                root=point(t)
                stem_end=point(u)
                k=len(v)
                v.extend([root-side*.005,root+side*.005,stem_end+side*.004,stem_end-side*.004])
                f.append((k,k+1,k+2,k+3))
                if i<2:continue
                for sign in BOTH:
                    k=len(v)
                    p=point(t+.015*sign)
                    out=.09*sin(t*pi)**.65*h
                    tip=p+side*out*sign+ray*out*.37+Vector((0,0,out*(.22-.57*t)))
                    middle=p.lerp(tip,.49)
                    v.extend([p,middle+ray*.021,tip,middle-ray*.023])
                    f.append((k,k+1,k+2,k+3))
            g.geo('fern',v,f)
        template=g.flush('Sword fern · crown '+str(idx))[0]
        for j in range(61):
            x=rng.choice(BOTH)*(37.8+rng.uniform(-1.1,10.7))
            y=rng.uniform(-8.1,47.8)
            if x>0:x+=3.8
            z=floor(x,y)
            o=template if j==0 else stage.object3(template.name,template.data)
            o.rotation_euler=(rng.uniform(-.218,.213),rng.uniform(-.17,.16),rng.random()*pi*2)
            size=rng.uniform(.56,1.19)
            o.scale=(size,)*3
            o.location=(x,y,z-.093)

