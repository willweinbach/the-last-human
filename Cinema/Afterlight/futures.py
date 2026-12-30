"""Return to Unit 07 and the district. All dimming happens at the light sources."""
from math import sin, pi
import bpy
from photography import camera, light, key, smooth, practical


def emission(m):
    if not m.node_tree: return
    for n in m.node_tree.nodes:
        if n.type=='EMISSION': yield n.inputs['Strength']
        if n.type=='BSDF_PRINCIPLED': yield n.inputs['Emission Strength']


def firehouse(s):
    # The roof banks alternate. Low beams catch first, then the warning banks.
    def pulse(t, side):
        phase=((t-18)/24-side*.5)%1
        return 0 if t<18 else (.025+.975*max(0,sin(2*pi*phase))**1.7)
    for m in bpy.data.materials:
        name=m.name.split(' · ')[-1]
        if name.startswith(('pulse','pixel')):
            peak=(67 if name.startswith('pixel') else 13)*(.59 if 'ice' in name else 1)
            for src in emission(m):
                for f in range(1,86):
                    key(src,'default_value',f,peak*pulse(f,int(name.endswith('B'))))
        elif name in ('bulb','park','lamp'):
            for n in m.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED':
                    n.inputs['Emission Color'].default_value=(1,.84,.61,1)
                    for t,v in [(1,0),(12,0),(15,27),(19,18)]:
                        key(n.inputs['Emission Strength'],'default_value',t,v)
    # Complement the small driving lights with warm projector filaments.
    from sets import mat,tube,glow
    filaments=mat('Projector optics',(1,.84,.65),.24,.07)
    glow(filaments,[(1,0),(12,0),(15,39),(19,21)])
    for side in (-1,1):
        x=side*(.796-.116*.556)
        tube('Low beam core',(x,-3.665,1.067),(x,-3.672,1.067),.042,filaments,n=48,bevel=.003)
        a=light(s,'Rain on apron',(side*.743,-3.731,1.07),(side,-10,0),0,(1,.82,.65),.20,.14)
        for t,v in [(1,0),(12,0),(15,370),(19,240)]: key(a,'energy',t,v)
        b=light(s,'Return on fender',(side*.87,-.89,2.92),(side*3.8,-4.8,.1),0,(1,.019,.005),.43,.15)
        c=light(s,'Door lining',(side*1.23,-1.8,2.86),(side*3,-2,1.9),0,(1,.014,.002),.29,.16)
        for t in range(1,86):
            v=pulse(t,int(side==1))
            key(b,'energy',t,162*v)
            key(c,'energy',t,42*v)
    # Opposite to the pull-out in First Call. Approach the left headlight.
    camera(s,[(0,(-.46,-16.56,1.04),(0,-2,1.47),(0,-3.7,1.3)),
              (43,(-1.67,-12.46,.90),(-.17,-2,1.32),(0,-3.7,1.24)),
              (86,(-2.22,-8.19,.68),(-.31,-2,1.38),(-.67,-3.7,1.16))],4.6,40)


def lights_out(s, close):
    # Multiply animated intensities instead of breaking their links.
    # Rolling interruption across Y (south to north), including the bounced
    # light. Keep the headlamps and lightning on the clouds.
    def drop(m, socket, cutoff):
        tree=m.node_tree
        gain=tree.nodes.new('ShaderNodeMath')
        gain.location=(socket.node.location.x-210,socket.node.location.y-440)
        gain.operation='MULTIPLY'
        if socket.is_linked:
            tree.links.new(socket.links[0].from_socket,gain.inputs[0])
        else:
            gain.inputs[0].default_value=socket.default_value
        tree.links.new(gain.outputs[0],socket)
        if cutoff:
            for f,val in [(cutoff-2,1),(cutoff,.08),(cutoff+1,.17),(cutoff+3,0)]:
                key(gain.inputs[1],'default_value',f,val)
        else:
            # Travelling power failure evaluated at the actual wall position.
            geo=tree.nodes.new('ShaderNodeNewGeometry')
            split=tree.nodes.new('ShaderNodeSeparateXYZ')
            ramp=tree.nodes.new('ShaderNodeMapRange')
            geo.location=(-1260,-1000); split.location=(-1020,-1000); ramp.location=(-812,-1000)
            tree.links.new(geo.outputs['Position'],split.inputs[0])
            tree.links.new(split.outputs['Y'],ramp.inputs['Value'])
            for f,y in [(1,-205),(12,-150),(46,3),(70,67),(86,350)]:
                key(ramp.inputs[1],'default_value',f,y)
                key(ramp.inputs[2],'default_value',f,y+5)
            tree.links.new(ramp.outputs[0],gain.inputs[1])
    for m in bpy.data.materials:
        if m.name.startswith(('Headlamp','Rear lights','Rain ','Coach','Sidelight','Saline')): continue
        ward=m.name.startswith(('Active indicator','Cool fluorescents','ECG','LCD','Pleth','Respiratory','Telemetry','Waveform','Ward','Emergency'))
        if not close and ward: continue
        for src in emission(m):
            if not src.is_linked and not src.default_value: continue
            timing=(47 if m.name.startswith(('ECG','LCD','Waveform','Telemetry','Pleth','Respiratory','Active indicator')) else 24) if close else 0
            drop(m,src,timing)
    for o in s.objects:
        if o.type!='LIGHT' or o.name.startswith(('Rain light','Far river','Low beams','Tail reflection','Cold roof')): continue
        if not close and o.name.startswith(('Soft ceiling','Headwall','Telemetry','Linear corridor')): continue
        t=(47 if o.name.startswith('Telemetry') else 24) if close else max(3,min(78,round(45+o.matrix_world.translation.y*.35)))
        practical(s,o.name,[(t-2,1),(t,.08),(t+1,.18),(t+3,0)])
    if close:
        p=(18.45,39.29,22.61)
        camera(s,[(0,(15.28,34.72,22.22),(18.1,39.3,22.46),p),
                  (37,(16.74,36.7,22.43),(18.29,39.3,22.54),p),
                  (74,(17.43,37.77,22.61),(18.45,39.3,22.59),p)],6.7,53)
        a=light(s,'Cold light through blinds',(16.79,37.21,23.8),p,3.6,(.28,.51,1),2.2,.38)
        for f,v in [(1,27),(29,23),(59,16),(72,10)]: key(a,'energy',f,v)
    else:
        s.view_settings.exposure+=.22


def dress(scene,name,start,length):
    if name=='on-bay': firehouse(scene)
    elif name=='on-road':
        # Lower than the old ambulance setup, passing the camera at the exit.
        for i,y in enumerate((-16,-39,-55)):
            light(scene,'Sodium %d'%i,(2.75,y,6.5),(0,y,1),1240,(1,.48,.18),4,.73)
        scene.camera.data.shift_y=-.014
        scene.camera.data.dof.aperture_fstop=4.0
        scene.render.motion_blur_shutter=.225
    elif name in ('out-city','out-bed'):
        lights_out(scene,name=='out-bed')
