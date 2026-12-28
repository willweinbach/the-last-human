"""Rebuild the emergency station from the game and fit a physical keypad."""
import json, math, random, subprocess
from array import array
import bpy
from mathutils import Vector
from math import sin, cos, pi, tau
from craft import (CACHE, ROOT, aim, area, box, ease, empty, fastener, glazed,
                   letter, lit, make_obj, metal, point, rgb, rod, web, window)
from wear import garment

def painted(spec):
    name,code=spec['name'],spec['color']
    key=name+' • '+code
    if name=='glass':
        return glazed(key,'f4faff' if code=='88abbc' else 'ffdad5',.016)
    rough,met,em=spec['rough'],spec['metal'],spec['glow']
    brushed=name in ('swirls','steel','servicemetal','aluminum','chrome','brassPull')
    if name.startswith('plate'):
        return metal(key,'353c42',.51,.54,.74)
    if name=='tripPatina':
        return metal(key,'ab1f13' if code=='f3e3d9' else 'f34c2e',.374,.29,.95,coat=.205)
    if name=='pushBoot':return metal(key,'dc2a1b',.361,.06,1.,coat=.093)
    if name=='brassPull':code='cb8b43'
    if name=='ventDust':code='24231e'
    if name=='iron' and code=='92261c':code='711613'
    if name=='enamel' and code=='d7d2bd':code='9a9d93'
    return metal(key,code,rough,met,0. if em else .88,1. if brushed else 0.,em*1.85,
                 .13 if name in ('enamel','varnish') else 0.)

def import_station():
    subprocess.run(['node', str(ROOT/'export.mjs')],check=True)
    source=json.loads((CACHE/'station.json').read_text())
    pivots=[]
    for a in source['actors']:
        label=a['spec'].get('part') or 'beacon'
        pivots.append(empty('Station • '+label,a['p']))
    for part in source['parts']:
        n,f=part['vertices'],part['triangles']
        par=None if part.get('actor') is None else pivots[part['actor']]
        geo=bpy.data.meshes.new(part['key'])
        with (CACHE/part['filename']).open('rb') as stream:
            def read(code,count):
                a=array(code);a.fromfile(stream,count)
                return a
            pos=read('f',n*3);norm=read('f',n*3);idx=read('i',f*3);mats=read('h',f)
        if par:
            for i in range(n*3):pos[i]-=par.location[i%3]
        geo.vertices.add(n);geo.vertices.foreach_set('co',pos)
        geo.loops.add(f*3);geo.loops.foreach_set('vertex_index',idx)
        geo.polygons.add(f);geo.polygons.foreach_set('loop_start',array('i',range(0,f*3,3)))
        for spec in part['materials']:geo.materials.append(painted(spec))
        geo.polygons.foreach_set('material_index',array('i',mats))
        geo.polygons.foreach_set('use_smooth',[True]*f)
        geo.update(calc_edges=True)
        geo.normals_split_custom_set_from_vertices([norm[i:i+3].tolist() for i in range(0,n*3,3)])
        make_obj(part['key'],geo,parent=par)
    for decal in source['labels']:
        pivot=pivots[decal['actor']]
        n=Vector(decal['normal'])
        offset=Vector(decal['p'])-pivot.location+n*.000245
        letter(decal['value'],offset,decal['w']*.91,decal['h']*.78,
               metal('Handle stencil','fff3e1',.42,.08,.4,glow=.11),pivot,
               pitch=-math.asin(n.z))
    # Identify the real hinge independently of the exporter's actor order.
    covers=[pivots[i] for i,a in enumerate(source['actors'])
            if a['spec'].get('id')=='kill' and a['spec'].get('part')=='cover']
    if len(covers)!=1:raise RuntimeError('Expected one emergency-station guard')
    return covers[0]

def kit():
    return {
        'alloy':metal('Tumbled aluminum','9da3a0',.36,.74,.84,1),
        'etched':metal('Parallel milled aluminum','677277',.358,.84,.74,1),
        'warm':metal('Satin nickel • raised legend','d3d7d3',.41,.698,.71,1),
        'black':metal('Black vinyl printing','090e14',.47,.145,.6),
        'rubber':metal('Lead EPDM sleeve','14151a',.614,.036,.69),
        'frame':metal('Cast body • smoke blue','20292e',.44,.473,.8,coat=.13),
        'vane':metal('Gunblue shoulders','243039',.416,.645,.86,1),
        'paper':metal('Screened porcelain printing','fff3de',.492,.045,.38,glow=.082),
        'patina':metal('Deep red enamel','af2c21',.365,.364,.7,coat=.24),
        'orange':metal('Amber ink','fab358',.374,.1,.54),
        'gold':metal('Bronze bushings','dca263',.28,.84,.62,1),
        'amber':metal('Apricot resin','ee5817',.38,.24,.7,coat=.12),
        'label':metal('Cream engraving','edf2e7',.44,.085,.28,glow=.22),
        'chrome':metal('Polished steel','afb7be',.19,.905,.5,1)
    }

def edge_nicks(x,y,z,width,height,m,count=12,seed=100,parent=None):
    rng=random.Random(seed)
    verts=[];faces=[]
    for q in range(count):
        flip=rng.randrange(2)
        a=rng.uniform(-.42,.42); b=rng.choice([-1,1])*rng.uniform(.445,.482)
        l=rng.uniform(.00045,.0048);k=rng.uniform(.00017,.00076)
        shape=[(-l,.1*k),(-l*.09,-.68*k),(.51*l,-.44*k),(l,k*.23),(-l*.14,k)]
        ii=len(verts)
        for dx,dz in shape:
            if flip:verts.append((x+width*b+dz,y,z+height*a+dx))
            else:verts.append((x+width*a+dx,y,z+height*b+dz))
        faces.append(tuple(range(ii,ii+5)))
    return web('Worn lettering edges',verts,faces,m,parent)

def led_matrix(x,z,litmat,darkmat,panel):
    # Individual curved dies sit behind a thin protector. The phosphor gets
    # cooler at the centre and falls away to red at the rolled resin lip.
    on=[];off=[]
    for row in range(-4,5):
        for col in range(-5,6):
            group=on if math.hypot(row,col)<=3.49 else off
            group.append((x+col*.00675,z+row*.00675))
    sections=24
    ring=[(cos(tau*i/sections),sin(tau*i/sections)) for i in range(sections)]
    socket=metal('Aged diode cup','513535',.413,.71,.59)
    for points,mat,profile in (
        (on+off,socket,[(.00264,.01502,None),(.00257,.01513,None),(.00234,.01516,None)]),
        (off,darkmat,[(.00236,.01512,None),(.00226,.01538,None),(.00174,.01576,None),(.001,.01592,None)]),
        (on,litmat,[(.00236,.01512,'6e0804'),(.00226,.01538,'b90803'),
                    (.00174,.01576,'f50e05'),(.001,.01594,'ff2915'),(.00047,.01598,'ff3721')])
    ):
        verts=[];faces=[];values=array('f')
        for X,Z in points:
            for level,(r,depth,code) in enumerate(profile):
                base=len(verts)
                verts.extend((X+r*a,-depth,Z+r*b) for a,b in ring)
                if code:values.extend((*rgb(code),1.)*sections)
                if level:
                    for i in range(sections):
                        j=(i+1)%sections
                        faces.append((base-sections+i,base-sections+j,base+j,base+i))
            if mat!=socket:faces.append(tuple(range(base,base+sections)))
        geo=web('Pressed optical dies',verts,faces,mat,panel).data
        geo.polygons.foreach_set('use_smooth',[True]*len(faces))
        if values:
            tint=geo.color_attributes.new(name='Diode',type='FLOAT_COLOR',domain='POINT')
            tint.data.foreach_set('color',values)
            tree=mat.node_tree
            field=tree.nodes.new('ShaderNodeVertexColor')
            field.layer_name=tint.name
            field.location=(-408,-420)
            tree.links.new(field.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Emission Color'])

def keypad(k):
    x=-.692
    plate=empty('KS-07 • tactile cipher panel',(x,-.076,1.409))
    def pad(name,c,d,m,r=0,seg=3):return box(name,c,d,m,r,plate,seg)
    pad('Weather seal',(0,.055,0),(.414,.076,.667),k['rubber'],.019,5)
    pad('Flanged backbox',(0,.029,0),(.404,.055,.663),k['frame'],.016,6)
    pad('Captive keyboard tray',(0,.009,0),(.393,.018,.647),k['etched'],.0085,5)
    pad('Hardened inset',(0,.0003,.011),(.369,.009,.594),k['frame'],.004)
    for dx in (-1,1):
        pad('Side flange',(dx*.189,-.002,0),(.007,.009,.643),k['chrome'],.002)
        for j in range(6):
            fastener((dx*.188,-.007,.286-.114*j),.0042,k['alloy'],k['rubber'],plate,angle=.517*j+.23)
        for q in (-1,1):
            fastener((dx*.163,-.006,q*.291),.0078,k['warm'],k['black'],plate,angle=dx*q*.383,hex=True)
    # One shutdown label and the three stable channel names, no secret numbers.
    letter('SHUTDOWN CODE',(0,-.0065,.275),.282,.0257,k['label'],plate,tracking=1.174)
    pad('Rule',(0,-.0052,.249),(.325,.0011,.0013),k['alloy'])
    pad('Channel recess',(0,-.006,.171),(.343,.013,.111),k['rubber'],.004)
    smoked=metal('Smoked filter','14090c',.236,.315,.41,coat=.29)
    sockets=metal('Unlit lenses','622027',.254,.2,0,glow=.14,coat=.17)
    smoked_overlay=glazed('Screen protector','fff4f3',.008)
    channels=[]
    for i,title in enumerate(('ADA','ATLAS','EVE')):
        dx=(i-1)*.1115
        letter(title,(dx,-.00675,.234),.082,.0131,k['paper'],plate,tracking=1.29)
        pad('Stainless reveal',(dx,-.009,.17),(.106,.008,.095),k['etched'],.0037)
        pad('Insulator lip',(dx,-.012,.17),(.100,.005,.089),k['black'],.002)
        pad('Phosphor mask',(dx,-.014,.17),(.095,.002,.082),smoked,.00091)
        pad('Smoked polycarbonate',(dx,-.0166,.17),(.094,.00077,.082),smoked_overlay,.00031)
        red,source=lit('Channel '+title,'ff1007',.022)
        red.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*rgb('622027'),1)
        base,bar=lit('Slot '+title,'ff2011',.39)
        led_matrix(dx,.174,red,sockets,plate)
        pad('Entry line',(dx,-.01552,.137),(.068,.0005,.0029),base,.0002)
        spill=point('Red bleed • '+title,(x+dx,-.125,1.582),.0001,'ff1e0c',.030)
        spill.visible_glossy=False
        channels.append((source,bar,spill))
    pad('Divider beneath display',(0,-.007,.094),(.344,.009,.0042),k['etched'],.002)
    pad('Floating anti-jam mask',(0,-.007,-.091),(.344,.009,.343),k['black'],.003)
    keymat=metal('Fine grain cap • graphite','475156',.363,.582,.824,1,coat=.135)
    # A bounded tactile assembly. No key ever moves on its own.
    for row,labels in enumerate((('1','2','3'),('4','5','6'),('7','8','9'),('CLR','0','ENTER'))):
        for col,label in enumerate(labels):
            dx=(col-1)*.1115;z=.035-.084*row
            pad('Switch well',(dx,-.011,z),(.106,.009,.079),k['etched'],.004)
            pad('Rubber dust boot',(dx,-.018,z),(.104,.016,.076),k['rubber'],.0066,4)
            pad('Aluminium skirt',(dx,-.023,z),(.092,.018,.062),k['alloy'],.004,5)
            cap=k['patina'] if label=='ENTER' else k['vane'] if label=='CLR' else keymat
            pad('Key '+label,(dx,-.030,z),(.091,.018,.061),cap,.0043,5)
            letter(label,(dx,-.0392,z+.0014),.071,.0152 if len(label)>1 else .0262,k['paper'],plate,raised=.00008)
            if label=='5':pad('Tactile index',(dx,-.0397,z-.021),(.015,.0019,.0026),k['alloy'],.00088)
            edge_nicks(dx,-.03915,z,.086,.052,k['warm'],5,550+row*3+col,plate)
    for dx in (-1,1):pad('Index rule',(dx*.114,-.0056,-.282),(.087,.0009,.0016),k['orange'])
    letter('K E S T R E L',(0,-.00595,-.282),.124,.0096,k['alloy'],plate)
    return channels

def enhancements(k):
    # Fine edge wear, the panel nameplate and a restrained hazard mark.
    face=empty('Steel faceplate additions')
    box('Long blank engraved plate',(0,.0698,1.733),(.393,.004,.071),k['black'],.0018,face)
    letter('EMERGENCY SHUTDOWN',(0,.0673,1.733),.335,.025,k['paper'],face,tracking=1.19)
    for sx in (-1,1):
        fastener((.183*sx,.0672,1.733),.0041,k['etched'],k['black'],angle=.31*sx)
    # The three witness toggles remain up when the guard opens.
    for j,name in enumerate(('ADA','ATLAS','EVE')):
        letter(name,(.649,-.0164,1.6515-.124*j),.069,.009,k['black'],tracking=1.33)
    for s in (-1,1):
        # Header field vanes on the ventilator call back to the red keys.
        for n in range(4):
            rod('Mounting lead',(s*(.93+.013*n),.077,1.13),(s*(.93+.013*n),.077,1.76),.0048,
                k['patina'] if n==0 else k['rubber'])
    # Corrosion tends to appear on proud edges. Each chip has its own contour.
    for s in (-1,1):
        edge_nicks(s*.377,.0728,1.367,.049,.764,k['chrome'],47,17+s)
    box('Utility wall',(0,1.105,1.5),(9,.29,5),k['frame'])
    box('Utility slab',(0,0,-.12),(9,9,.22),k['vane'])

def lighting(k):
    # Motivated by ceiling windows, the two vertical lamps and a utility bulb.
    area('Ceiling wash',(-1.42,-.39,2.92),(-.28,0,1.45),28.,'d1e8ff',(.94,.26))
    area('Utility practical',(.16,-.221,1.896),(.0,0,1.304),2.69,'ffbf78',(.67,.043),spread=118)
    area('Steel edge',(.94,-.56,1.23),(-.06,0,1.336),5.71,'82cbff',(.135,1.22))
    area('Operator bounce',(.10,-1.48,2.3),(-.24,0,1.56),3.25,'aecde9',(.69,.38))
    area('Pale shaft',(-1.47,-.29,1.419),(-.26,0,1.449),5.16,'b1e2fa',(.066,.95))
    for s in (-1,1):
        area('Task strip',(.223*s,.003,1.54),(.01,-.126,1.462),.295,'ffd6a0',(.029,.141))
    # A frosted side window adds readable satin highlights on the ribs.
    area('Worn grip bounce',(.20,-1.236,1.618),(.004,-.162,1.499),1.01,'ffded2',(.47,.13),spread=42)
    area('Casing rim',(-.34,-.357,1.755),(.01,-.131,1.485),.32,'e1f6fe',(.015,.211))
    streak=area('Glass return',(-.79,-.98,1.417),(-.692,-.09,1.587),.18,'deecff',(.021,.79))
    streak.rotation_euler.rotate_axis('Z',.46)
    stop=area('Rotating beacon',(-1.315,-.54,2.157),(-.6,0,1.557),2.9,'ff2912',(.135,.39))
    return stop,streak

def setup_station():
    k=kit()
    cover=import_station()
    channels=keypad(k)
    enhancements(k)
    garment(k,cover)
    beacon=lighting(k)
    return cover,channels,beacon

def camera_station(shot,frame,cam,rig):
    cover,channels,(beacon,streak)=rig
    length={'code':80,'switch':88}[shot]
    t=(frame-1)/(length-1)
    q=.763*t+.237*ease(t)
    for i,(lamp,bar,spill) in enumerate(channels):
        start=(19,40,61)[i]
        level=window(frame,start-1,start+1.5) if shot=='code' else 1.
        strike=math.exp(-max(0.,frame-start-1.)*.64) if shot=='code' else 0.
        lamp.default_value=.014+level*(9.2+strike*8.)
        bar.default_value=.4+2.*level
        spill.data.energy=.00002+level*(.116+strike*.195)
    streak.location[0]=-.615+.583*q if shot=='code' else -.164+.811*q
    streak.data.energy=.23 if shot=='code' else .059
    if shot=='code':
        cover.rotation_euler[0]=0
        beacon.data.energy=2.35+18*max(0,cos(t*tau-1.31))**5
        # A 56 mm prime tracks left on a curved rail. The first part of
        # the move clears the number keys as the first slot receives a digit.
        eye=Vector((-.426-.657*q,-1.237+.472*q,1.752+.093*q))
        target=Vector((-.672-.042*q,-.092,1.509+.111*window(frame,-5,21)))
        scale=56./(42.+15.4*window(frame,-2,21)-2*window(frame,23,47)+1.3*q)
        cam.location=target+(eye-target)*scale
        aim(cam,target)
        focus=Vector((-.821+.238*window(frame,12,72),-.091,1.578))
        cam.data.lens=56.
        cam.data.dof.aperture_fstop=3.35+2.12*q
    else:
        open_fraction=window(frame,18,68)
        release=window(frame,18,24)*.014*(1.-window(frame,24,34))
        overshoot=.022*math.exp(-max(0,frame-68)*.19)*sin(max(0,frame-68)*.77)
        cover.rotation_euler[0]=-1.96*open_fraction-release-overshoot
        beacon.data.energy=1.5+18.*max(0,cos(t*tau*1.16-1.93))**5
        # Start wide enough to connect the panel and the catch. A fixed
        # 41 mm prime swings in under the moving guard to finish on PULL.
        cam.location=(-1.298+1.458*q,-1.898-.279*sin(q*pi)+1.125*window(frame,31,95),1.575-.223*q)
        aim(cam,(-.526+.534*window(frame,-7,78),-.098+.014*q,1.398+.087*window(frame,35,78)))
        cam.data.lens=41.
        focus=Vector((-.64+.64*window(frame,1,45),-.095-.066*q,1.534-.035*q))
        cam.data.dof.aperture_fstop=3.53-.76*sin(q*pi)
    cam.data.dof.focus_distance=(focus-cam.location).dot(cam.rotation_euler.to_matrix()@Vector((0,0,-1)))
