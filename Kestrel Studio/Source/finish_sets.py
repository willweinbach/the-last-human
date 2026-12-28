"""Response scales for the interior material library. Preserve the colour and instrument attributes."""
from mill import *
def classify(name,glass):
 if glass:
  if name=='rain':return 'Weather face',.024,.179,.003,.0
  if name=='frost':return 'Etched face',.207,.386,0.,0.
  return 'Interior glazing',.019,.116,.012,0.
 if name in ['fabric','hide','chair','jacket','foam','carry','textileSeat','repairCloth','packing','cubicleWeave','clothTape','radioFoam','wristStrap','batt','bagFilm','dustJacket']:return 'Cloth and seating',.46,.938,.0,.0
 if name in ['steel','iron','steelDoor','servicemetal','zinc','machineSatin','aluminum','drawnCopper','copperPipe','brassPull','chrome','hubGold','hubCoil','annealed','copperBraid','foil','diamond','busbar','swirls','relayBrass','rackScrews']:return 'Formed metal',.103 if name=='chrome' else .191,.69,.063,.34 if name in ['chrome','steel','aluminum','machineSatin','swirls','drawnCopper','brassPull'] else .13
 if name in ['wood','varnish','beechDesk','edgeLaminate','deskWear','officeCork','dispatchCork','joist','trivetGranules']:return 'Joinery',.259,.818,.224 if 'Cork' not in name else .012,0.
 if name in ['porcelain','mug','blackCeramic','pearlCeramic','intakeStone','coffee','trayPolish']:return 'Glaze',.095,.552,.347,0.
 if name in ['epoxy','pebble','groundSlate','floorWear','matting','scuff','concrete','casting']:return 'Mineral and floor',.249 if name in ['epoxy','pebble'] else .366,.841,.114 if name=='epoxy' else .038,0.
 if name in ['paper','archiveBox','sticking','printerPaper','officePaper']:return 'Paper',.482,.909,0.,0.
 if name in ['rubber','grip','pushBoot','hubSeal','cordFilm','rubberBoot','nylon','lead','ribbon','conduit','motorCord']:return 'Elastomer and insulation',.293,.846,.031,0.
 if name in ['riceStarch','peaSkin','carrotFibre','wokOil']:return 'Provision',.235,.818,.177,0.
 if name in ['instruments','working displays','portrait','frost','screen','optical','plexi','glass']:return 'Display',.134,.492,.196,0.
 if name in ['tripPatina','enamel','powder','serviceEnamel','gearDoor','toughCase','titan','paint','consoleCream','fieldPlate']:return 'Powder and lacquer',.212,.693,.21,0.
 if name in ['servers','accelerators','switches','rackback','drives','distribution','transformer','heatexchanger','airBank','patchRear','rackStile','vaultDrives','circuitBoard','powerShelf','grille','mesh','cooling','patchframe','rail','filter','induction','patchframe']:return 'Instrument metalwork',.233,.78,.063,.134
 if name in ['mouse','keycap','abs','keypad','latchBakelite','relayPBT','printerResin']:return 'Tooling',.243,.684,.078,0.
 return 'Printed and utility finish',.16,.85,.03,0.
def refine(name,m,glass=False):
 cat,low,high,coat,anis=classify(name,glass)
 t=m.node_tree;new=t.nodes.new;add=t.links.new;bs=bsdf(m)
 m['surface_class']=cat;m['roughness_limits']=[low,high]
 def node(k,x,y,label):
  a=new('ShaderNode'+k);a.label=label;a.location=(x,y);return a
 def sig(k,x,y,label):
  inp=bs.inputs[k]
  if not inp.is_linked:return
  src=inp.links[0].from_socket;z=node('Clamp',x,y,label);z.inputs[1].default_value=low;z.inputs[2].default_value=high
  add(src,z.inputs[0]);add(z.outputs[0],inp);return z
 bs.inputs['Coat Weight'].default_value=coat
 # Insulating varnish and physically limited roughness on the fibre, tooling and metallic finishes.
 for n in list(t.nodes):
  if n.type=='TEX_IMAGE' and n.image:
   n.interpolation='Cubic' if cat not in ['Display','Printed and utility finish'] else 'Linear'
  if n.type=='BUMP':
   value={'Weather face':(.00027,.198),'Interior glazing':(.000033,.073),'Display':(.000034,.093),'Paper':(.000068,.128),'Formed metal':(.000133,.167),'Instrument metalwork':(.00117,.308),'Cloth and seating':(.000259,.268),'Joinery':(.000119,.146),'Glaze':(.000057,.113),'Mineral and floor':(.000243,.183),'Powder and lacquer':(.000093,.124),'Tooling':(.000086,.147),'Elastomer and insulation':(.000115,.189)}.get(cat)
   if value:n.inputs['Distance'].default_value=value[0];n.inputs['Strength'].default_value=value[1]
  if n.type=='CLAMP' and n.label=='Bounded roughness':n.inputs[1].default_value=low;n.inputs[2].default_value=high
  if cat=='Weather face' and n.type=='MATH' and n.operation=='MULTIPLY':
   for sk in n.inputs[:2]:
    if not sk.is_linked and abs(sk.default_value-.15)<.0001:sk.default_value=.073
 for key in ('Anisotropic','Anisotropic IOR Level'):
  if key in bs.inputs:
   bs.inputs[key].default_value=anis
   break
 if cat=='Cloth and seating':
  bs.inputs['Sheen Weight'].default_value=.117 if name in ['hide','bagFilm'] else .246;bs.inputs['Sheen Roughness'].default_value=.597
  bs.inputs['Specular IOR Level'].default_value=.376
 if cat in ['Weather face','Interior glazing']:
  bs.inputs['IOR'].default_value=1.518
  if not bs.inputs['Roughness'].is_linked:bs.inputs['Roughness'].default_value=.028
 if cat=='Paper':bs.inputs['Specular IOR Level'].default_value=.32
 if cat in ['Elastomer and insulation','Tooling']:bs.inputs['IOR'].default_value=1.493
 if cat=='Mineral and floor':bs.inputs['IOR'].default_value=1.453
 if cat in ['Formed metal','Glaze','Tooling','Powder and lacquer','Joinery','Display','Instrument metalwork']:
  bs.inputs['Coat IOR'].default_value=1.488;bs.inputs['Coat Roughness'].default_value=.201 if cat in ['Display','Glaze'] else .312
 # Break the large-scale repetition on floors and ceilings. Object position is measured in metres.
 if cat=='Mineral and floor' or name in ['ceiling','powder','deskWear','titan','servicemetal','cubicleWeave']:
  coord=node('TexCoord',-1614,1393,'Actual dimensions')
  tex=node('TexNoise',-1363,1393,'Finish variation   /   mottling');add(coord.outputs['Object'],tex.inputs[0])
  tex.inputs['Scale'].default_value=.827 if cat=='Mineral and floor' else 3.116
  tex.inputs['Detail'].default_value=5.63;tex.inputs['Roughness'].default_value=.592;tex.inputs['Distortion'].default_value=.196
  basic=bs.inputs['Base Color'];tex_a=node('Math',-976,1421,'Production tolerance');tex_a.operation='MULTIPLY_ADD';add(tex.outputs[0],tex_a.inputs[0]);diff=.39 if cat=='Mineral and floor' else .17;tex_a.inputs[1].default_value=diff;tex_a.inputs[2].default_value=1.-.5*diff
  mult=node('VectorMath',-670,1474,'Broad value changes');mult.operation='SCALE'
  if basic.is_linked:
   add(basic.links[0].from_socket,mult.inputs[0]);add(tex_a.outputs[0],mult.inputs[3]);add(mult.outputs[0],basic)
  inp=bs.inputs['Roughness']
  if inp.is_linked:
   value=node('Math',-936,1182,'Polish   /   broad');value.operation='MULTIPLY_ADD'
   add(tex.outputs[0],value.inputs[0]);value.inputs[1].default_value=.214;value.inputs[2].default_value=-.107
   rough=node('Math',-654,1176,'Roughness   /   local');rough.operation='ADD';add(inp.links[0].from_socket,rough.inputs[0]);add(value.outputs[0],rough.inputs[1]);add(rough.outputs[0],inp);sig('Roughness',-306,1162,'Specified finish')
 if name in ['instruments','working displays','portrait']:
  strength=bs.inputs['Emission Strength']
  if strength.is_linked and strength.links[0].from_node.type=='MATH':
   factor=strength.links[0].from_node
   factor.inputs[1].default_value=13.8 if name=='portrait' else 16.37
 # Missing micron-scale rolled edge response. Geometry is retained wherever the source already has a bevel.
 if name in ['steel','machineSatin','chrome','aluminum','serviceEnamel','brassPull','latchBakelite','tripPatina','consoleCream','titan','relayPBT','pushBoot','keycap','hubGold','beechDesk','gearDoor','servicemetal','powder','zinc','rackScrews','abs','enamel','copperPipe']:
  bv=node('Bevel',-146,-1341,'Tool radius in metres')
  bv.inputs['Radius'].default_value=.00073 if name in ['titan','beechDesk','servicemetal','zinc'] else .000356
  bv.samples=3
  ch=bs.inputs['Normal']
  if ch.is_linked:add(ch.links[0].from_socket,bv.inputs['Normal'])
  add(bv.outputs[0],ch)
def light(o,a,i):
 circuit=a['circuit'];room=a['room'];L=o.data;x,y,z=o.location
 # New exterior practicals replace the original sky cards. Keep proxies available for editorial reuse.
 if abs(x)>21.1 or y<-22.22 or y>24.1 or abs(a['color'][0]-.329729)<.0002:
  o['replaced_by']='Integrated grounds and exterior luminaires';o.hide_render=True;o.hide_viewport=True;return
 base={'archive':.834,'compute':.873,'plant':.834,'ops':.813,'spine':.792,'staff':.781,'lobby':.946}[room]
 rng=random.Random(7041+i*39)
 if circuit=='house':
  L.energy*=base*(.862+rng.random()*.251)
  # Warm service lamps, cool LED service runs and an occasional lamp at standby.
  tint={'staff':(1,.91,.814),'ops':(.827,.884,1.),'archive':(.891,.982,1.),'lobby':(1,.91,.813),'spine':(.812,.913,1.),'compute':(.842,.931,1.),'plant':(.868,.958,1.)}[room]
  t=rng.uniform(.138,.364);L.color=tuple((1-t)*x+t*y for x,y in zip(L.color,tint))
  if i%7==3:L.energy*=.733
  L.spread=radians(135 if z>2.6 else 157)
 elif circuit=='work':L.energy*=.981+rng.uniform(-.092,.105)
 elif circuit=='alert':L.energy*=1.31
 elif circuit=='server' and L.energy<.01:L.energy=.077
 L.specular_factor=.86
 o['calibrated_power']=L.energy
