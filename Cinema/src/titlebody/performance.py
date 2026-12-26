"""Small articulated and secondary motions for the operator.

A single continuous elbow bend is shared by fabric, cuffs, seams, water
beads and the hand. This leaves no floating trim when the forearm turns.
The loose hair has soft ends that react a little later than the head.
"""
import math
import numpy as np
import bpy
from .forms import axis, U, origin, ramp, unit


def smooth(t, a, b):
    return float(ramp((t-a)/(b-a)))


def pulse(t, a, b, c, d):
    return smooth(t,a,b)-smooth(t,c,d)


class Field:
    """Modifier shared among parts in the same rest space."""
    def __init__(self, label):
        g = self.tree = bpy.data.node_groups.new(label,'GeometryNodeTree')
        g.interface.new_socket(name='Geometry',in_out='INPUT',socket_type='NodeSocketGeometry')
        g.interface.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
        g.is_modifier = True
        self.link = g.links.new
        src = self.make('NodeGroupInput',-1100,470,'Physical piece')
        self.set = self.make('GeometryNodeSetPosition',740,431,'Deformed surface')
        out = self.make('NodeGroupOutput',981,456,'Result')
        self.link(src.outputs[0], self.set.inputs['Geometry'])
        self.link(self.set.outputs[0], out.inputs[0])

    def make(self, name, x, y, label):
        n = self.tree.nodes.new(name)
        n.location = (x,y)
        n.label = label
        return n

    def span(self, v, lo, hi, x, y, name, gain=1.):
        q = self.make('ShaderNodeMapRange',x,y,name)
        q.clamp = True
        q.interpolation_type='SMOOTHSTEP'
        q.inputs[1].default_value = lo
        q.inputs[2].default_value = hi
        q.inputs[4].default_value = gain
        self.link(v,q.inputs[0])
        return q.outputs[0]

    def product(self, v, gain, x, y, label):
        val = self.make('ShaderNodeMath',x,y,label)
        val.operation = 'MULTIPLY'
        self.link(v,val.inputs[0])
        if hasattr(gain,'node'):
            self.link(gain,val.inputs[1])
        else:
            val.inputs[1].default_value = gain
        return val.outputs[0]

    def apply(self, targets):
        for ob in targets:
            mod = ob.modifiers.new(self.tree.name,'NODES')
            mod.node_group=self.tree

    def rotate(self, point, pivot, direction, amount, x, y, label):
        spin = self.make('ShaderNodeVectorRotate',x,y,label)
        spin.rotation_type = 'AXIS_ANGLE'
        spin.inputs['Center'].default_value = pivot
        spin.inputs['Axis'].default_value = unit(direction)
        self.link(point,spin.inputs['Vector'])
        self.link(amount,spin.inputs['Angle'])
        return spin.outputs[0]


def animate(socket, pairs):
    for frame, value in pairs:
        socket.default_value = value
        socket.keyframe_insert(data_path='default_value', frame=frame)


def arm(r, sign):
    anchor = r.arms[sign]
    label = 'Right' if sign>0 else 'Left'
    f = Field(label+'   /   soft elbow and forearm')
    local = origin(anchor)
    position = f.make('GeometryNodeInputPosition',-1100,98,'Fitting pose').outputs[0]
    separate = f.make('ShaderNodeSeparateXYZ',-841,58,'Height down arm')
    f.link(position,separate.inputs[0])
    hinge = axis(np.array([512.+sign*327.,843.,-26.])-local)*U
    wrist = axis(np.array([512.+sign*393.,1297.,72.])-local)*U
    height = separate.outputs['Z']
    flex = f.span(height,hinge[2]+.063,hinge[2]-.062,-626,93,'Elbow transition')
    distal = f.span(height,hinge[2]-.015,wrist[2]-.031,-626,-241,'Lower arm torsion')
    bend = f.make('ShaderNodeValue',-628,360,'Lift').outputs[0]
    twist = f.make('ShaderNodeValue',-624,-538,'Pronation').outputs[0]
    a = f.product(flex,bend,-329,168,'Weighting at elbow')
    b = f.product(distal,twist,-332,-174,'Weighting at wrist')
    # Twist first, so the forearm axis moves with the elbow.
    rot = f.rotate(position,hinge,wrist-hinge,b,-109,191,'Rotate forearm')
    rot = f.rotate(rot,hinge,[.92,sign*(-.316),-.102],a,181,242,'Flex elbow')
    f.link(rot,f.set.inputs['Position'])

    lift,pronation=[],[]
    for frame in range(1,145):
        t = (frame-1.)/24. - (.094 if sign>0 else .32)
        recoil = pulse(t,.43,1.79,2.04,3.31)
        drop = pulse(t,2.46,3.37,3.74,5.02)
        flexion = .0221*recoil-.0062*drop+.0048*math.sin(1.545*t-.25)
        turning = .081*pulse(t,.584,1.847,2.343,3.88)-.0223*drop
        if sign<0:
            flexion = .0124*recoil+.0046*math.sin(1.614*t)
            turning = -.0221*recoil+.016*math.sin(1.94*t)
        lift.append((frame,flexion))
        pronation.append((frame,turning))
    animate(bend,lift)
    animate(twist,pronation)
    targets = [o for o in anchor.children if o.type in ('MESH','CURVES')]
    if any(np.linalg.norm(o.location)>.0001 for o in targets):
        raise ValueError('Forearm pieces must share one fitting origin')
    f.apply(targets)


def spring(skull, label, select, response, delay, fixed=False):
    targets=[ob for ob in skull.children if ob.type=='CURVES' and select(ob.name)]
    if not targets:
        return
    f = Field('Damp hair   /   '+label)
    v = f.make('GeometryNodeSplineParameter',-973,-5,'Along each filament').outputs['Factor']
    sl = f.make('GeometryNodeSplineLength',-976,-351,'Length of loose section').outputs['Length']
    weight = f.span(v,.115,.886,-696,21,'Free of the root')
    bend = f.span(sl,.014,.142,-692,-344,'More give in longer wisps')
    if fixed:
        tip = f.span(v,1.,.622,-434,-63,'Held at the tip')
        weight = f.product(weight,tip,-201,-23,'Movement at midspan')
    weight = f.product(weight,bend,44,12,'Free displacement')
    xyz = f.make('ShaderNodeCombineXYZ',-85,291,'Delayed follow-through')
    motion = f.make('ShaderNodeVectorMath',341,246,'Flexible ends')
    motion.operation='SCALE'
    f.link(xyz.outputs[0],motion.inputs[0])
    f.link(weight,motion.inputs['Scale'])
    f.link(motion.outputs[0],f.set.inputs['Offset'])
    vectors=[]
    for frame in range(1,145):
        t=(frame-1.)/24.-delay
        lean=pulse(t,.503,1.445,1.451,2.284)
        lag=pulse(t,1.67,2.523,2.57,3.403)
        recover=pulse(t,3.16,4.68,4.71,5.87)
        air=.63*math.sin(5.201*t+.72)+.3*math.sin(t*2.76)
        vectors.append(U*response*np.array([
            -2.54*lean+1.55*lag+.821*recover+.642*air,
            -.739*lean-.39*lag+.44*math.cos(3.437*t),
            -.364*lean+.21*lag+.314*air]))
    for i in range(3):
        animate(xyz.inputs[i],[(k+1,p[i]) for k,p in enumerate(vectors)])
    f.apply(targets)


def blink(skull):
    # One involuntary blink as the sound changes. Closing is quicker than
    # reopening. A per-point vector carries both lash roots and the wet rim.
    targets=[o for o in skull.children if o.get('eyelid')]
    f=Field('Eyes   /   blink')
    delta=f.make('GeometryNodeInputNamedAttribute',-551,99,'Upper and lower lid motion')
    delta.data_type='FLOAT_VECTOR'
    delta.inputs['Name'].default_value='Lid travel'
    w=f.make('ShaderNodeValue',-567,-173,'Close').outputs[0]
    motion=f.make('ShaderNodeVectorMath',114,249,'Travel at the lash line')
    motion.operation='SCALE'
    f.link(delta.outputs['Attribute'],motion.inputs[0])
    f.link(w,motion.inputs['Scale'])
    f.link(motion.outputs[0],f.set.inputs['Offset'])
    animate(w,[(1,0.),(29,0.),(30,.444),(31,.984),(32,1.),(34,.35),(37,0.),(144,0.)])
    f.apply(targets)


def articulate(r):
    blink(r.skull)
    for sign in [-1,1]:
        arm(r,sign)
    spring(r.skull,'loose at the temple',lambda x:x.startswith('Tendril   /   '),1.09,.158)
    spring(r.skull,'escaping the knot',lambda x:x.startswith('Knot   /   flyaways'),1.74,.096)
    spring(r.skull,'over the crown',lambda x:x.startswith('Crown   /   flyaways'),.886,.069,True)
    spring(r.skull,'against the collar',lambda x:x.startswith('Nape   /   '),.694,.231)
