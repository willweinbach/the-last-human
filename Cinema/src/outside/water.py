"""Physical wave crests and glints that travel across the photographed standing-water mask."""
from .fabricate import *
from .surfaces import SCANS
from PIL import Image

def impact_sites(amount,generator):
    # Match the painter in surfaces.asphalt. A positive V in Blender points up in
    # the scan, whereas rows in the decoded PNG run down from its top edge.
    with Image.open(SCANS/'roadPools.png') as im:
        water=np.asarray(im.convert('L'))
    height,width=water.shape
    candidates=np.empty((int(5800*amount),2))
    candidates[:,1]=generator.uniform(-38.6,-4.81,len(candidates))
    width_at_y=np.interp(candidates[:,1],[-38.6,-22.,-4.81],[7.81,15.38,25.05])
    candidates[:,0]=generator.uniform(-1.,1.,len(candidates))*width_at_y-.304*candidates[:,1]
    x,y=candidates.T
    i=((x/19.)%1*width).astype(np.int64)
    j=((-y/10.6875)%1*height).astype(np.int64)
    return candidates[water[j,i]>119]

def insert_mesh(name,verts,faces,material):
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set('co',verts.astype('f').ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index',faces.astype(np.int32).ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set('loop_start',np.arange(len(faces),dtype=np.int32)*faces.shape[1])
    mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    mesh.materials.append(material)
    mesh.update()
    return stage.object3(name,mesh)

def crests(g,amount=1.):
    if amount<=0:return
    rng=np.random.default_rng(359)
    sites=impact_sites(amount,rng)
    for group in range(13):
        origin=sites[group::13]
        count=len(origin)
        if not count:continue
        # Sub-pixel slope rather than white painted arcs. The two shoulders
        # intersect the asphalt plane and the reflected image folds round each crest.
        n=14
        ring=np.asarray(circle(n))
        geom=np.array([-.0045,0.,.0045])[None,:,None,None]
        variance=rng.uniform(.82,1.13,(count,1,1,1))
        uneven=rng.uniform(.97,1.03,(count,1,n,1))
        def phase(radius,height):
            xy=origin[:,None,None,:]+ring[None,None,:,:]*(radius+geom)*variance*uneven
            z=np.zeros((count,3,n,1))-.00153
            z[:,1:2,:,:]=height*variance-.001
            return np.concatenate((xy,z),axis=3).reshape((-1,3)).astype('f')
        corners=np.asarray([(t*n+i,t*n+i+n,t*n+(i+1)%n+n,t*n+(i+1)%n)
                            for t in range(2) for i in range(n)])
        faces=(np.arange(count)[:,None,None]*n*3+corners[None,:,:]).reshape((-1,4))
        wave=insert_mesh('Rain · reflected wavelets',phase(.006,-.0008),faces,g.mat['water'])
        wave.visible_shadow=False
        wave.visible_diffuse=False
        wave.shape_key_add(name='Contact')
        keys=[]
        for name,r,h in [('Crown',.013,.00197),('Wave',.056,.00084),('Settle',.103,-.0006)]:
            key=wave.shape_key_add(name=name,from_mix=False)
            key.data.foreach_set('co',phase(r,h).ravel())
            keys.append(key)
        period=12+group%7
        begin=group-period*2
        while begin<141:
            for dt,weights in [(0,(0,0,0)),(1,(1,0,0)),(period//2,(0,1,0)),(period-1,(0,0,1))]:
                for key,weight in zip(keys,weights):
                    stage.key(key,'value',begin+dt,weight)
            begin+=period

