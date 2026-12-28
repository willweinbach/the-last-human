"""Check timing and the 2.22:1 centre composition without rendering."""
from mathutils import Vector
from unit import FPS,N,drive_y


def check_scene(s,shot,road,body):
    if s.render.fps!=FPS or s.render.fps_base!=1 or (s.frame_start,s.frame_end)!=(1,N[shot]):
        raise ValueError("Camera rate or range does not match the edit")
    if not s.render.use_motion_blur or s.render.image_settings.color_depth!='16':
        raise ValueError("Negative requires motion blur and 16-bit output")
    hubs=[o for o in road.children if o.name.startswith('Contact patch')]
    wipers=[o.children[0] for o in body.children if o.name.startswith('Wiper pivot')]
    strobes=[o for o in body.children if o.type=='LIGHT' and 'bank' in o]
    if len(hubs)!=4 or len(wipers)!=2:raise ValueError("Incomplete vehicle rig")
    if bool(strobes)!=(shot!='bay'):raise ValueError("Warning lamps on wrong take")
    if shot=='run-close':
        landmarks={
            'contact':(road,(1.061,-2.421,.002)),
            'rim':(road,(1.076,-2.421,.432)),
            'quarter strobe':(body,(1.138,-2.427,1.279)),
            '07':(body,(1.038,-1.274,.825)),
        }
    else:
        landmarks={
            'front word':(body,(0.,-.732,2.736)),
            'roof':(body,(1.135,-.727,3.112)),
            'bumper':(body,(-1.,-3.682,.431)),
            'contact':(road,(1.061,-2.421,.002)),
            'rear':(body,(1.171,3.713,3.104)),
        }
    margins={name:(1.,0) for name in landmarks}
    travels=[]
    sweeps=[]
    flashes=[]
    last_rotation=None
    for f in range(1,N[shot]+1):
        s.frame_set(f)
        expected=drive_y(f) if shot!='bay' else 0.
        if abs(road.location.y-expected)>.0002:raise ValueError(f'Trajectory at {f}')
        travels.append(hubs[0].rotation_euler.x)
        sweeps.append(wipers[0].rotation_euler.y)
        if strobes:flashes.append(strobes[0].data.energy)
        cam=s.camera
        rotation=cam.matrix_world.to_quaternion()
        if last_rotation and rotation.rotation_difference(last_rotation).angle>.12:
            raise ValueError(f'Camera jump at {f}')
        last_rotation=rotation
        if cam.data.dof.focus_distance<=.20:raise ValueError(f'Focus at {f}')
        inverse=cam.matrix_world.inverted()
        for label,(root,p) in landmarks.items():
            x,y,z=inverse @ root.matrix_world @ Vector(p)
            if z>=0:raise ValueError(f'{label} behind camera at {f}')
            k=cam.data.lens/(-z*cam.data.sensor_width)
            margin=.5-max(abs(x*k),abs(y*k*4096/1844))
            margins[label]=min(margins[label],(margin,f))
    def changes(seq):return bool(seq) and max(seq)-min(seq)>.01
    for label,seq in (('wheel',travels),('wiper',sweeps),('lights',flashes)):
        if changes(seq)!=(shot!='bay'):raise ValueError(f'Unexpected {label} animation')
    for name,(margin,frame) in margins.items():
        if margin<0:raise ValueError(f'{name} outside active composition at {frame}')
        print(f'{name:<16} {margin*100:6.2f}% minimum crop clearance at frame {frame}')
    print(f'Checked {N[shot]} frames for {shot}',flush=True)
    s.frame_set(1)

