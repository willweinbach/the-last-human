"""Bonded film scans. A swatch is measured along its long edge in metres.

Each material has independent image information for pigment and for handling
or water. The primary micro-relief follows the grain rather than the sheen.
The larger wrinkles and beads are in the underlying geometry.
"""
from pathlib import Path
from functools import lru_cache
from types import SimpleNamespace
from PIL import Image
import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3] / 'output'


@lru_cache(maxsize=64)
def path(key):
    for folder in ['imagegen', 'negative-4k']:
        p = ROOT / folder / (key + '.png')
        if p.exists():
            with Image.open(p) as im:
                if sorted(im.size) == [2160, 3840]:
                    return p
    raise FileNotFoundError('Missing a native 4K source for ' + key)


@lru_cache(maxsize=64)
def reflectance(p):
    # Measure the linear reference white and variation for small remapping.
    with Image.open(p) as src:
        src.thumbnail((440,440))
        a = np.array(src.convert('RGB'), dtype=np.float32) / 255.
    a = np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    gray = a @ np.array([.2126, .7152, .0722], dtype=np.float32)
    return a.mean(axis=(0, 1)), float(gray.mean()), max(float(gray.std()), .00033)


class Surface:
    def __init__(self, label, uv=False, strand=False):
        m = self.mat = bpy.data.materials.new(label)
        self.uv = uv
        self.strand = strand
        self.row = 0
        self.scan_names = []
        self.new = m.node_tree.nodes.new
        self.link = m.node_tree.links.new
        self.bs = bs = m.node_tree.nodes.get('Principled BSDF')
        bs.location = (680, 350)
        out = m.node_tree.nodes.get('Material Output')
        out.location = (1020, 350)
        if strand:
            m.node_tree.nodes.remove(bs)
            self.bs = bs = self.node('BsdfHairPrincipled', 680, 350, 'Wet keratin')
            bs.model = 'HUANG'
            bs.parametrization = 'COLOR'
            self.link(bs.outputs[0], out.inputs['Surface'])
            fiber = self.node('HairInfo', -1970, 290, 'Individual fibre')
            tex = self.node('CombineXYZ', -1780, 250, 'Radial variation and length')
            self.link(fiber.outputs['Random'], tex.inputs['X'])
            self.link(fiber.outputs['Intercept'], tex.inputs['Y'])
            self.coords = tex.outputs[0]
        else:
            tex = self.node('TexCoord', -1760, 360, 'Pattern coordinates' if uv else 'Bonded object space')
            self.coords = tex.outputs['UV' if uv else 'Object']

    def node(self, kind, x, y, name):
        n = self.new('ShaderNode' + kind)
        n.label = name
        n.location = (x,y)
        return n

    def scan(self, key, span, offset=(0.,0.,0.)):
        image_path = path(key)
        im = bpy.data.images.get(image_path.name)
        if im is None:
            im = bpy.data.images.load(str(image_path), check_existing=True)
            if sorted(im.size) != [2160, 3840]:
                raise ValueError('Native input required for ' + key)
            if bpy.context.scene.get('test_lights_only', False):
                im.scale(*(i // 4 for i in im.size[:]))
        if not bpy.context.scene.get('test_lights_only', False) and sorted(im.size) != [2160, 3840]:
            raise ValueError('The operator requires unscaled 4K originals')
        ratio = im.size[0] / im.size[1]
        y = 505 - self.row * 518
        self.row += 1
        self.scan_names.append(key)
        scaling = self.node('VectorMath', -1550, y, 'Footprint on the surface')
        scaling.operation = 'MULTIPLY'
        c = 1. / span
        scaling.inputs[1].default_value = ((1.,1.,1.) if self.strand else
                                             (c,c*ratio,c) if self.uv else (c,c,c*ratio))
        self.link(self.coords, scaling.inputs[0])
        coord = scaling.outputs[0]
        if any(offset):
            shift = self.node('VectorMath', -1355, y, 'Place the swatch')
            shift.operation = 'ADD'
            shift.inputs[1].default_value = offset
            self.link(coord, shift.inputs[0])
            coord = shift.outputs[0]
        tex = self.node('TexImage', -1140, y, key + '  •  4K')
        tex.image = im
        tex.interpolation = 'Linear'
        if not self.uv:
            tex.extension='MIRROR'
        if not self.uv and not self.strand:
            tex.projection = 'BOX'
            tex.projection_blend = .31
        self.link(coord,tex.inputs['Vector'])
        luma = self.node('RGBToBW', -840, y-131, 'Luma of '+key)
        self.link(tex.outputs[0], luma.inputs[0])
        rgb, avg, dev = reflectance(image_path)
        self.mat['scan_'+str(self.row)] = key
        self.mat['width_m_'+str(self.row)] = span
        self.mat['uv_offset_'+str(self.row)] = tuple(offset)
        return SimpleNamespace(name=key, rgb=tex.outputs[0], output=luma.outputs[0],
                               reference=rgb, mean=avg, spread=dev, y=y)

    def normalize(self, info, a, b, name, x=-620, dy=0, window=2.8):
        k = self.node('MapRange', x, info.y+dy, name)
        for index, val in enumerate([info.mean - window*info.spread, info.mean + window*info.spread, a, b]):
            k.inputs[1+index].default_value = val
        self.link(info.output,k.inputs[0])
        return k.outputs[0]

    def op(self, method, a, b, x, y, label):
        n = self.node('Math',x,y,label)
        n.operation = method
        for i,v in enumerate([a,b]):
            if isinstance(v, (int, float, np.number)):
                n.inputs[i].default_value = v
            else:
                self.link(v,n.inputs[i])
        return n.outputs[0]

    def normal(self, height, metres, scale, x, y, previous=None):
        n = self.node('Bump', x, y, 'Surface offset in metres')
        n.inputs['Distance'].default_value = metres
        n.inputs['Strength'].default_value = scale
        self.link(height, n.inputs['Height'])
        if previous is not None:
            self.link(previous, n.inputs['Normal'])
        return n.outputs[0]

    def set(self, **kw):
        for name, value in kw.items():
            socket = next(s for s in self.bs.inputs if s.name == name.replace('_',' '))
            if hasattr(value, 'node'):
                self.link(value, socket)
            else:
                socket.default_value = value

    def colour(self, tex, rgb, mix):
        # Use the full photograph, retain chroma differences between fibres.
        target = np.array(rgb)
        self.mat.diffuse_color = (*rgb,1)
        modulate = self.node('VectorMath', -554, 626, 'Dyed to matched average reflectance')
        modulate.operation = 'MULTIPLY'
        modulate.inputs[1].default_value = tuple(mix*target/np.maximum(tex.reference,.001))
        self.link(tex.rgb, modulate.inputs[0])
        base = self.node('VectorMath', -296, 626, 'Substrate reflectance')
        base.operation = 'ADD'
        base.inputs[1].default_value = tuple(target*(1.-mix))
        self.link(modulate.outputs[0], base.inputs[0])
        colour=base.outputs[0]
        if mix>1.:
            # Local wear increases contrast in the scan. Keep the darkest
            # threads nonnegative when the substrate is especially dark.
            floor=self.node('VectorMath',-37,641,'Minimum dyed reflectance')
            floor.operation='MAXIMUM'
            floor.inputs[1].default_value=tuple(target*.073)
            self.link(colour,floor.inputs[0])
            colour=floor.outputs[0]
        self.link(colour,self.bs.inputs['Color' if self.strand else 'Base Color'])

    def finish(self):
        if len(set(self.scan_names)) < 2:
            raise ValueError('A second handling source is required on ' + self.mat.name)
        self.mat['physical_source'] = self.scan_names[0]
        self.mat['finish_layers'] = ','.join(self.scan_names[1:])
        return self.mat


def stock(label, rgb, primary, secondary, rough, *, relief=.00017, bump=.25,
          amount=.67, offset=0., wear=.084, uv=False, rain=0., metal=0.,
          sheen=0., coat=0., ior=1.47, subsurface=0., transmission=0.):
    graph = Surface(label, uv)
    phase=(.114,.389,.118) if primary[0]=='auricle' else (offset,offset*.5,.52)
    a = graph.scan(*primary,phase)
    graph.colour(a,rgb,amount)
    b = graph.scan(*secondary, (.382,.613,.359))
    grain = graph.normalize(a,0.,1.,'Fibre or casting relief')
    n = graph.normal(grain, relief, bump, -339, 202)
    r = graph.normalize(b,rough+wear,rough-wear,'Independent gloss variation')
    if uv and rain:
        weave=graph.normalize(a,-.156,.124,'Catch from the nap',x=-595,dy=-279,window=2.16)
        r=graph.op('ADD',r,weave,-249,-173,'Return from raised threads')
    if rain:
        c = graph.scan('beadedWater', .225, (.21,.74,.11))
        wet = graph.normalize(c,0.,rain,'Residual spray and beading',window=3.4)
        wet.node.inputs[1].default_value = c.mean + (.11 if uv else .78)*c.spread
        wet.node.inputs[2].default_value = c.mean + (2.47 if uv else 3.91)*c.spread
        n = graph.normal(wet, .00057, .715 if uv else .441, -32, -384, n)
        # Clearcoat gathers on the high, damp portions of the garment.
        film = graph.op('MULTIPLY', wet,.53, -330,-637,'Retained water film')
        coat = graph.op('ADD', film,coat, -85,-702,'Protective treatment and water')
        sheen_loss = graph.op('MULTIPLY', wet,.179, 159,-628,'Smoother under rain')
        r = graph.op('SUBTRACT',r,sheen_loss, 183,-318,'Damp textile')
        r = graph.op('MAXIMUM',r,.079,381,-311,'Minimum wet roughness')
    graph.set(Metallic=metal, Roughness=r, Normal=n, IOR=ior,
              Specular_IOR_Level=.34 if uv and not metal else .45, Sheen_Weight=sheen, Coat_Weight=coat,
              Coat_Roughness=.262 if rain else .193, Coat_Normal=n)
    if subsurface:
        graph.set(Subsurface_Weight=subsurface, Subsurface_Scale=.00132,
                  Subsurface_Radius=(1.,.51,.27), Subsurface_IOR=1.39)
    if transmission:
        graph.set(Transmission_Weight=transmission)
    return graph.finish()


def cluster():
    # The macro image spans a combed wet cluster. The UV tangent points
    # across its width so the anisotropic reflection follows the bend.
    s=Surface('Wet locks   /   aligned cuticles',uv=True)
    dye=s.scan('brownPlait',.111)
    water=s.scan('beadedWater',.073,(.383,.266,.0))
    s.colour(dye,(.0206,.0106,.0068),.774)
    tangent=s.node('Tangent',-242,-321,'Direction of growth')
    tangent.direction_type='UV_MAP'
    tangent.uv_map='Pattern'
    n=s.normal(s.normalize(dye,.0,1.,'Cuticle relief'),.000047,.47,-169,73)
    s.set(Normal=n, Roughness=s.normalize(water,.384,.182,'Moisture distribution'),
          Anisotropic=.67, Tangent=tangent.outputs[0], Anisotropic_Rotation=0.,
          Coat_Weight=.191, Coat_Roughness=.227, Coat_Normal=n, IOR=1.531)
    return s.finish()


def hair_material(loose=False):
    label='Escaped ends   /   partially dry' if loose else 'Soaked chestnut   /   shaft and cuticle'
    s = Surface(label, strand=True)
    pigment = s.scan('brownPlait', .1)
    gloss = s.scan('beadedWater', .22, (.41,.208,.0))
    s.colour(pigment, (.0129,.0057,.0033), .708)
    s.set(Roughness=s.normalize(gloss,.291,.159,'Wet locks and individual fibres'), IOR=1.553,
          Aspect_Ratio=.869, Random_Roughness=.103, Reflection=.681, Transmission=.633, Secondary_Reflection=.651)
    if loose:
        s.set(Reflection=.194, Transmission=.201, Secondary_Reflection=.391)
    return s.finish()


def build():
    path.cache_clear()
    make = stock
    stone = ('stormShell', .111)
    web = ('nylon', .086)
    coat = ('jacket', .184)
    silver = ('returnBand', .116)
    skin = ('auricle', .121)
    bead = ('beadedWater', .216)
    black = ('charcoal',.068)
    rubber = ('lead',.047)
    grip = ('rubberBoot',.038)
    optic = ('optical', .045)
    steel = ('chrome', .088)
    satin = ('swirls', .085)
    hair = ('brownPlait',.105)
    a = SimpleNamespace()
    a.shell = make('Night shell   /   dyed nylon', (.004,.0049,.006), stone, coat, .437,
                   uv=True, amount=1.78, relief=.000499, bump=.863, rain=.69, sheen=.014, coat=.032, wear=.179)
    a.yoke = make('Shoulder   /   wet ripstop', (.007,.009,.013), stone, coat, .418,
                  uv=True, offset=.23, amount=2.223, relief=.000751, bump=.866, rain=.96, sheen=.012, coat=.044, wear=.198)
    a.lining = make('Folded in   /   neck facing', (.004,.00425,.005), coat, web, .457,
                    uv=True, relief=.000198, bump=.297, sheen=.075)
    a.edge = make('Black seam piping', (.006,.008,.011), web, stone, .471,
                  relief=.000101, rain=.34, coat=.063)
    a.thread = make('Bonded polyamide lockstitch', (.026,.029,.038), web, coat, .491,
                    relief=.000059, bump=.124, amount=.37, sheen=.17)
    a.band = make('Glass-beaded silver return', (.134,.131,.114), silver, coat, .453,
                  uv=True, relief=.000275, bump=.642, rain=.77, amount=3.831, metal=.244, coat=.044)
    a.tab = make('Sleeve patch   /   undyed twill', (.313,.291,.247), silver, web, .523,
                 uv=True, relief=.000241, rain=.45, amount=2.583)
    a.mark = make('Dark embroidered thread', (.005,.005,.009), web, black, .56, relief=.0001)
    a.belt = make('Bound webbing   /   coal', (.006,.004,.004), ('nylon',.127), coat, .456, uv=True,
                  relief=.00045, bump=.667, rain=.52, amount=1.61, sheen=.019)
    a.pouch = make('Equipment pouch   /   waxed cloth', (.0041,.0037,.0039), ('nylon',.103), coat, .498,
                   uv=True, relief=.000332, bump=.643, rain=.61, amount=1.41)
    a.trousers = make('Navy service twill', (.008,.009,.012), coat, web, .54, uv=True,
                      relief=.000264, bump=.572, sheen=.086, amount=1.41)
    a.poly = make('Textured polymer housings', (.015,.017,.019), black, rubber, .393, relief=.000084,
                  bump=.39, rain=.427, coat=.048, amount=1.27)
    a.faceplate = make('Transceiver   /   graphite-filled front',(.0065,.007,.0081),black,grip,.527,
                       relief=.000171,bump=.615,rain=.412,amount=1.56,coat=.014,ior=1.391)
    a.rubber = make('Moulded rubber', (.006,.006,.007), rubber, grip, .475, relief=.000088, coat=.022)
    a.flex = make('Insulated cord   /   soft black', (.006,.0065,.0072), rubber, satin, .341,
                  relief=.000069, coat=.154)
    a.earbud = make('In-ear receiver   /   polished', (.006,.007,.009), optic, satin, .222,
                    relief=.000043, coat=.24)
    a.steel = make('Bead blasted stainless', (.42,.4,.36), steel, satin, .316, metal=.932, relief=.000039)
    a.blacksteel = make('Anodized   /   worn edges', (.045,.042,.047), black, satin, .339,
                        metal=.73, relief=.000036)
    a.screen = make('Transducer grille screen', (.003,.004,.006), web, black, .64, relief=.00021)
    a.skin = make('Cheek   /   wet olive', (.238,.128,.082), skin, bead, .475,
                  bump=.623, relief=.000185, amount=1.752, ior=1.428, coat=.064, subsurface=.631)
    a.flush = make('Pinna   /   thin skin', (.256,.117,.074), skin, bead, .426,
                   bump=.426, relief=.00015, amount=1.481, ior=1.415, coat=.067, subsurface=.76)
    a.lip = make('Lip and lid margin', (.283,.075,.051), skin, bead, .386,
                 bump=.219, relief=.000131, ior=1.423, coat=.123, subsurface=.52)
    a.nail = make('Nail   /   keratin',(.31,.156,.121),skin,optic,.35,
                  relief=.00006,bump=.14,ior=1.53,coat=.147,subsurface=.21)
    a.recess = make('Concha and nostril shadow', (.057,.014,.01), skin, black, .664,
                    relief=.000108, ior=1.4, subsurface=.24)
    a.sclera = make('Wet lower lid', (.307,.241,.201), skin, optic, .182,
                    relief=.000026, ior=1.37, coat=.294, subsurface=.6)
    a.cap = make('Hair mass   /   tied chestnut', (.004,.0029,.0021), hair, bead, .586,
                 uv=True, relief=.000223, bump=.675, coat=.041)
    a.lock = make('Combed locks', (.007,.0039,.0027), hair, bead, .428,
                  relief=.00019, bump=.652, coat=.049)
    a.hair = hair_material()
    a.fuzz = hair_material(True)
    a.crest = cluster()
    a.water = make('Surface tension   /   drops', (.911,.935,.963), optic, bead, .056,
                   relief=.000007, bump=.068, amount=.058, ior=1.333, wear=.021, transmission=.957)
    return a
