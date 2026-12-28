"""Steep rock, weathered benches and meadow beside the access road.
Local-space, scale-referenced normal reconstruction. No UV projection from the camera.
"""
from weatherkit import *
from scans import Field
def station(t,name,point,x,y):
 ng=D.node_groups.new('13   |   Rock   •   '+name.replace('_',' '),'ShaderNodeTree')
 ng.interface.new_socket(name='Position',in_out='INPUT',socket_type='NodeSocketVector')
 for nm in ('Reflectance','Roughness','Strike','Slope'):
  ng.interface.new_socket(name=nm,in_out='OUTPUT',socket_type='NodeSocketVector')
 inp=ng.nodes.new('NodeGroupInput');out=ng.nodes.new('NodeGroupOutput')
 inp.location=(-4913,847);out.location=(-729,-74)
 f=object.__new__(Field);f.tree=ng;f.w=ng.links.new
 maps,n=f.tangent(inp.outputs[0],name)
 for src,dst in zip(maps,out.inputs):f.w(src,dst)
 block=t.tree.nodes.new('ShaderNodeGroup');block.node_tree=ng;block.location=(x,y);block.width=232
 block.label=name.replace('_',' ').title()
 t.w(point,block.inputs[0])
 return block.outputs
def finish(m):
 t=Field(m,(.074,.082,.074),.693,.058);t.point.node.location=(-3670,74)
 g=t.n('NewGeometry',-3474,1590)
 norm=t.xform(g.outputs['Normal'],'WORLD','OBJECT',-3110,1476)
 nz=t.coords(norm,-2887,1399)[2]
 p=t.point
 r=t.noise(p,'Lateral variation',-3433,373,.0201,3.71,.61,.027)
 zed=t.coords(p,-3156,1837)[2]
 flow=t.noise(t.vec(p,(.089,.091,.012),-3395,851),'Vertical stains',-3164,941,.513,6.1,.681,.381).outputs[0]
 carved=t.noise(p,'Offsets along the strike',-3454,-561,.0577,2.7,.516,.211)
 driftB=t.vec(carved.outputs[1],(4.233,5.112,4.792),-3109,-559)
 warp=t.vec(t.vec(r.outputs[1],(11.74,13.56,9.48),-3135,35),driftB,-2947,-217,'ADD')
 warped=t.vec(p,warp,-2795,73,'ADD')
 drift=t.vec(p,(.0197,.026,.038),-3234,-1141)
 flaws=t.noise(drift,'Seams',-2891,-1056,1.39,6.677,.641,.11).outputs[0]
 # Each exposure is broken up by irregular changes in slope and seepage.
 mask=t.op(nz,t.op(flaws,.496,'MULTIPLY',-2489,1397),'ADD',-2238,1531)
 steepness=t.ran(mask,.657,1.05,0,1,-1987,1584,'Rock outcrops')
 high=t.ran(zed,91.,181.,1,0,-2515,1821,'Tree line')
 zone=t.ran(mask,1.,1.298,0,1,-1944,1231,'Meadows')
 meadow=t.op(high,zone,'MULTIPLY',-1715,1247)
 patch=t.ran(flaws,.316,.656,.061,.791,-1887,2227,'Exposed faces')
 cover=t.op(steepness,t.ran(zed,67,180,1.,.242,-2034,1880),'MULTIPLY',-1714,1668)
 thin=t.op(cover,patch,'MAXIMUM',-1471,1675)
 # Scans retain their metre calibration, with a small local warp to avoid gridding.
 plates=[]
 for i,(name,span,stretch) in enumerate([('marble_cliff_04',12.66,(1.,1.,.924)),('aerial_rocks_04',80.,(1.,1.,1.134)),('rocky_terrain_02',90.,(1.,1.,.893))]):
  u=t.vec(warped,tuple(v/span for v in stretch),-2479,516-509*i)
  plates.append(station(t,name,u,-2158,541-509*i))
 def palette(i,saturation,value,exponent,y):
  hue=t.n('HueSaturation',-1772,y,'Mineral colour')
  t.link(hue.inputs['Color'],plates[i][0]);t.link(hue.inputs['Saturation'],saturation)
  power=t.n('Gamma',-1554,y);t.link(power.inputs[0],hue.outputs[0]);power.inputs[1].default_value=exponent
  return t.vec(power.outputs[0],value,-1361,y)
 # Lower the warm carbonate reflectance to a dark wet silicate value.
 face=palette(0,.39,(.329,.384,.436),1.399,742)
 ribs=palette(1,.463,(1.741,1.812,1.924),1.128,399)
 turf=palette(2,.624,(.844,.935,.916),1.061,32)
 out=t.mix(meadow,t.mix(thin,face,ribs,-1078,596,'Cliff and talus'),turf,-847,512,'Soft floor')
 wet=t.ran(flow,.329,.664,.332,1.195,-899,977,'Groundwater stains')
 brightness=t.ran(r.outputs[0],.203,.701,.423,1.218,-1299,1162,'Water corridors')
 fade=t.op(wet,brightness,'MULTIPLY',-656,896)
 color=t.scale(out,fade,-412,578)
 def layer(idx,y,label):
  low=t.mix(thin,plates[0][idx],plates[1][idx],-1121,y,label)
  return t.mix(meadow,low,plates[2][idx],-862,y,label)
 gloss=t.ran(layer(1,-145,'Mineral roughness'),.225,.894,.343,.845,-499,-135)
 direction=layer(3,-588,'Normal fields')
 n=t.unit(t.vec(norm,t.scale(direction,1.543,-618,-608),-407,-625,'ADD'),-187,-654)
 normal=t.xform(n,'OBJECT','WORLD',34,-697)
 v=t.bump(plates[1][2],.546,3.741,-132,-958,'Fissures',normal)
 normal=t.bump(plates[0][2],.788,1.027,101,-1142,'Shattered faces',v)
 grit=t.noise(p,'Microfracture',-592,-1560,2.183,6,.584,.304).outputs[0]
 normal=t.bump(grit,.416,.048,377,-838,'Fracture matrix',normal)
 # Measured elevation of meadow hummocks at sufficiently low slopes.
 normal=t.bump(plates[2][2],.368,.911,539,-1056,'Hummocks and runout',normal)
 # A metre-scale surface under the planted verge. Blend as a function of the actual
 # slope and altitude so the low shelves never inherit the coarse alpine moss field.
 grit=t.vec(p,(.342,.342,.34),-2442,-2168)
 bark=t.noise(p,'Organic bedding',-3164,-3127,.643,4.313,.611,.287)
 du=t.vec(bark.outputs[1],(.075,.081,.025),-2771,-2672)
 uv=t.vec(grit,du,-2203,-2168,'ADD')
 leaf=t.lookup('forest_leaves_02',uv,-1921,-2445)
 level=t.ran(zed,8.4,39.3,.873,0.,-1267,-2455)
 mask=t.op(nz,t.op(bark.outputs[0],.222,'MULTIPLY',-1711,-3715),'ADD',-1453,-3364)
 floor=t.ran(mask,.866,1.086,.0,1.,-1173,-2949)
 factor=t.op(floor,level,'MULTIPLY',-854,-2693)
 damp=t.ran(bark.outputs[0],.192,.711,.126,.431,-1257,-3537)
 lower=t.scale(t.vec(leaf[0],(.462,.642,.491),-1182,-2222),damp,-953,-2132)
 color=t.mix(factor,color,lower,148,-1608,'Stony shoulder')
 spread=t.ran(leaf[1],.38,.97,.312,.667,-569,-2254)
 gloss=t.mix(factor,gloss,spread,368,-1896,'Saturated humus')
 rel=t.bump(leaf[2],.719,.0264,-877,-3241,'Matted foliage')
 q=t.vec(leaf[3],(.76,.76,1.),-573,-3587)
 vector=t.vec(q,(.38,.38,.5),-316,-3564,'SUBTRACT')
 v=t.xform(vector,'OBJECT','WORLD',-102,-3407)
 slope=t.vec(rel,v,-17,-3091,'ADD')
 normal=t.unit(t.mix(factor,normal,slope,251,-2656,'Leaf ridges'),525,-2661)
 t.end(color,gloss,normal)
 m['field_records']='Poly Haven CC0, Marble Cliff 04 (12.66m), Aerial Rocks 04 (80m), Rocky Terrain 02 (90m)'
 return m

