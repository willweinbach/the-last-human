"""Coated building skins, luminaires and wet paving sourced from the production image library."""
from .fabricate import ROOT
from pathlib import Path
import bpy
import stage
import materials

from .scans import SCANS
ICE=(.68,.87,1)
WHITE=(1,.92,.78)
GOLD=(1,.395,.115)
RED=(1,.014,.004)

def scan(preferred,alternate):
    return preferred if (SCANS/(preferred+'.png')).exists() else alternate

def load(name,color=False):
    f=SCANS/(name+'.png')
    im=bpy.data.images.load(str(f.resolve()),check_existing=True)
    mode='sRGB' if color else 'Non-Color'
    if im.colorspace_settings.name!=mode:im.colorspace_settings.name=mode
    return im

def asphalt(m):
    tree=m.node_tree
    nodes=tree.nodes
    new=nodes.new
    link=tree.links.new
    bs=nodes.get('Principled BSDF')
    base='roadPools' if (SCANS/'roadPools.png').exists() else 'grime'
    m['wet_source']=base
    im=new('ShaderNodeTexImage')
    im.image=load(base)
    im.location=(-1250,-640)
    co=next(n for n in nodes if n.type=='TEX_COORD')
    vec=new('ShaderNodeVectorMath')
    vec.operation='MULTIPLY'
    vec.inputs[1].default_value=(1/19.,1/10.6875,1)
    vec.location=(-1480,-640)
    link(co.outputs['Object'],vec.inputs[0])
    link(vec.outputs[0],im.inputs['Vector'])
    gray=new('ShaderNodeRGBToBW')
    gray.location=(-980,-620)
    link(im.outputs[0],gray.inputs[0])
    mean,sd=materials.stats(base)
    def remap(target,lo,hi,y):
        step=new('ShaderNodeMapRange')
        step.interpolation_type='SMOOTHERSTEP'
        step.location=(-640,y)
        step.inputs[1].default_value=mean-.35*sd
        step.inputs[2].default_value=mean+.71*sd
        step.inputs[3].default_value=lo
        step.inputs[4].default_value=hi
        link(gray.outputs[0],step.inputs[0])
        link(step.outputs[0],target)
    bump=next(n for n in nodes if n.type=='BUMP')
    remap(bump.inputs['Strength'],.63,.037,-550)
    remap(bs.inputs['Coat Roughness'],.297,.082,-820)
    remap(bs.inputs['Coat Weight'],.47,1,-1090)
    bs.inputs['Coat IOR'].default_value=1.334
    link(bump.outputs[0],bs.inputs['Coat Normal'])

def palette():
    out={}
    def skin(name,file,rgb,rough=.39,metal=.12,scale=1.8,depth=.0016,amp=.6,coat=0,emit=0):
        m=stage.lit('EXT · '+name,rgb,metal,rough,coat,emit=emit)
        materials.skin(m,file,scale,.27,min(rough*.5,.135),depth,amp)
        bs=m.node_tree.nodes.get('Principled BSDF')
        # Keep rectangular surveys at their native physical aspect. Concrete run-off
        # projects down the vertical axis on both east and south elevations.
        tree=m.node_tree
        im=next(n for n in tree.nodes if n.type=='TEX_IMAGE')
        iw,ih=SCANS.size(file)
        if iw!=ih:
            axes=tree.nodes.new('ShaderNodeVectorMath')
            axes.operation='MULTIPLY'
            source_aspect(tree,axes,iw/ih,1.,-2070,-362)
            axes.location=(-1380,-320)
            tree.links.new(im.inputs['Vector'].links[0].from_socket,axes.inputs[0])
            tree.links.new(axes.outputs['Vector'],im.inputs['Vector'])
        if file in ('rainCrete','zinc','asphalt','concrete','highwayPaint','iron','scuff','servicemetal','fleetTopcoat'):
            # Recover chromatic weather marks as a separate channel from pigment.
            color=bs.inputs['Base Color']
            grain=tree.nodes.new('ShaderNodeVectorMath')
            grain.operation='SCALE'
            grain.inputs[3].default_value=.52/materials.stats(file)[0]
            grain.location=(-610,826)
            tree.links.new(im.outputs['Color'],grain.inputs[0])
            tint=tree.nodes.new('ShaderNodeVectorMath')
            tint.operation='ADD'
            tint.inputs[1].default_value=(.48,.48,.48)
            tint.location=(-392,824)
            tree.links.new(grain.outputs[0],tint.inputs[0])
            dye=tree.nodes.new('ShaderNodeVectorMath')
            dye.operation='MULTIPLY'
            dye.location=(-172,646)
            tree.links.new(tint.outputs[0],dye.inputs[0])
            tree.links.new(color.links[0].from_socket,dye.inputs[1])
            tree.links.new(dye.outputs[0],color)
        if coat:
            bs.inputs['Coat IOR'].default_value=1.334
            bs.inputs['Coat Roughness'].default_value=.142
        out[name]=m
        return bs
    cast=scan('rainCrete','concrete')
    for i,f in enumerate([.95,.87,1,.78,1.055]):
        skin('cast'+str(i),cast,(.29*f,.284*f,.26*f),.57,.015,5.3,.009,.93,.225)
    skin('slab','concrete',(.25,.24,.212),.57,0,3.4,.008,.84,.5)
    skin('asphalt','asphalt',(.043,.045,.047),.52,.01,2.35,.0082,.95)
    asphalt(out['asphalt'])
    skin('mark',scan('highwayPaint','floorWear'),(.69,.415,.076),.39,0,.89,.003,.95,.5)
    skin('white','floorWear',(.62,.6,.52),.47,0,1.38,.003,.93,.43)
    skin('water','rainImpact',(.029,.033,.034),.256,.012,1.25,.00064,.38,.86)
    skin('hose','rubber',(.763,.386,.026),.359,.036,.229,.00063,.39,.438)
    skin('tie','nylon',(.483,.193,.016),.511,.016,.316,.0012,.496,.048)
    skin('reflector','vinyl',(.732,.579,.098),.284,.194,.241,.00053,.234,.51)
    skin('gateArm','enamel',(.658,.673,.624),.346,.266,.732,.00107,.456,.408)
    skin('safety','enamel',(.76,.335,.024),.34,.24,1.1,.001,.62,.58)
    skin('red','enamel',(.45,.028,.014),.36,.34,1,.002,.68,.62)
    skin('porcelain','porcelain',(.29,.32,.296),.23,.06,.57,.001,.47,.35)
    skin('powder','powder',(.113,.131,.135),.38,.38,2.8,.002,.62,.4)
    skin('panel','servicemetal',(.233,.246,.24),.4,.42,3.9,.002,.84,.27)
    skin('graphite','joist',(.062,.074,.081),.34,.55,2.5,.002,.85,.52)
    skin('black','charcoal',(.012,.017,.021),.46,.16,1.39,.002,.64,.23)
    skin('rubber','rubber',(.024,.021,.019),.55,.04,.74,.002,.52,.18)
    skin('steel','steel',(.272,.297,.303),.283,.78,1.3,.0011,.56,.61)
    skin('alum','aluminum',(.524,.542,.537),.32,.65,1.73,.0018,.52,.25)
    skin('zinc','zinc',(.274,.28,.26),.39,.64,.87,.0024,.76,.53)
    skin('iron','iron',(.123,.102,.088),.39,.71,1.9,.0024,.79,.46)
    skin('chrome','chrome',(.6,.619,.632),.18,.91,.81,.0006,.34,.27)
    skin('grille','grille',(.075,.079,.075),.38,.62,.52,.005,.94,.2)
    skin('fins','heatexchanger',(.156,.162,.157),.4,.61,1.56,.005,.93,.36)
    skin('birch','wood',(.68,.483,.284),.36,.09,1.581,.0017,.66,.18)
    skin('walnut','wood',(.204,.119,.058),.33,.11,1.269,.0021,.83,.36)
    skin('bark','wood',(.063,.047,.036),.63,.01,2.61,.017,.87,.17)
    skin('forestfloor','firNeedles',(.063,.053,.038),.723,.01,1.74,.042,.87,.12)
    skin('fern','firNeedles',(.029,.067,.031),.41,.013,.92,.003,.625,.36)
    skin('fir',scan('firNeedles','ventDust'),(.023,.043,.03),.61,.015,1.3,.011,.85,.2)
    skin('moss',scan('firNeedles','ventDust'),(.048,.063,.032),.59,.01,.97,.005,.88,.4)
    skin('fleet','fleetTopcoat',(.452,.457,.434),.291,.17,1.61,.00016,.122,.423)
    skin('tinted','rain',(.016,.023,.033),.079,.34,1.477,.00084,.154,.8)
    hazard=skin('hazard','frost',GOLD,.28,.045,.15,.0006,.104,.34,18)
    for frame in range(-14,146,20):
        for dt,power in ((0,.07),(2,18.4),(8,18.4),(11,.07)):
            stage.key(hazard.inputs['Emission Strength'],'default_value',frame+dt,power)
    drop=skin('drops','rain',(.964,.976,.988),.048,0,.74,.000024,.014,.04)
    drop.inputs['IOR'].default_value=1.334
    drop.inputs['Transmission Weight'].default_value=.979
    drop.inputs['Thin Wall'].default_value=True
    # A drop crosses a pixel during only a fraction of its short exposure.
    # A single interface accounts for the exposure-weighted glint. Preserve
    # the background on exit instead of darkening it through a second shell.
    tree=out['drops'].node_tree
    clear=tree.nodes.new('ShaderNodeBsdfTransparent')
    clear.location=(123,376)
    clear.inputs['Color'].default_value=(1,1,1,1)
    geo=tree.nodes.new('ShaderNodeNewGeometry')
    geo.location=(-86,842)
    coverage=tree.nodes.new('ShaderNodeMath')
    coverage.operation='MULTIPLY_ADD'
    coverage.location=(163,634)
    tree.links.new(geo.outputs['Backfacing'],coverage.inputs[0])
    coverage.inputs[1].default_value=-.32
    coverage.inputs[2].default_value=.32
    composite=tree.nodes.new('ShaderNodeMixShader')
    composite.location=(471,506)
    tree.links.new(coverage.outputs[0],composite.inputs[0])
    tree.links.new(clear.outputs[0],composite.inputs[1])
    tree.links.new(drop.outputs[0],composite.inputs[2])
    tree.links.new(composite.outputs[0],tree.nodes.get('Material Output').inputs['Surface'])
    glass=skin('glass','rain',(.72,.83,.81),.039,.025,1.78,.00077,.089,.09)
    glass.inputs['Transmission Weight'].default_value=.968
    glass.inputs['IOR'].default_value=1.49
    glass.inputs['Thin Wall'].default_value=True
    for name,rgb,emit in [('fluor',ICE,8),('lamp',WHITE,12),('amber',GOLD,19),('beacon',RED,29),
                          ('dull',(.66,.82,.89),.43),('exit',(.021,1,.44),6.2)]:
        skin(name,'frost',rgb,.32,.01,.62,.001,.085,.24,emit)
    for name,tint,strength in (('honey',GOLD,16),('iceCell',ICE,8.4),('milk',WHITE,11.6)):
        skin(name,'lampPrism',tint,.294,.013,.173,.00063,.28,.224,strength)
    for name,tint in (('sodiumLens',(.984,.509,.129)),('rubyLens',(.958,.087,.041))):
        lens=skin(name,'plexi',tint,.157,.012,.163,.00018,.061,.316)
        lens.inputs['IOR'].default_value=1.49
        lens.inputs['Transmission Weight'].default_value=.942
        lens.inputs['Thin Wall'].default_value=True
    skin('ceramicCup','mug',(.43,.405,.337),.241,.023,.279,.00042,.271,.28)
    skin('vanDeck','oilScuff',(.185,.162,.14),.408,.62,.859,.0039,.755,.17)
    skin('pull','brassPull',(.526,.474,.317),.251,.791,.528,.00034,.481,.274)
    skin('tread','rubberBoot',(.031,.032,.029),.63,.01,.237,.00274,.789,.18)
    skin('boot','rubberBoot',(.038,.038,.041),.44,.098,.085,.0017,.624,.39)
    skin('tripTrim','tripPatina',(.412,.025,.013),.35,.28,.467,.00114,.37,.56)
    skin('gateKey','grip',(.078,.086,.092),.398,.18,.136,.0006,.471,.17)
    skin('grit','casting',(.119,.101,.078),.46,.71,1.19,.0039,.83,.31)
    skin('brew','coffee',(.036,.011,.004),.097,.002,.112,.00018,.364,.53)
    skin('stain','coffeeRings',(.162,.079,.024),.324,.01,.217,.00031,.451,.117)
    skin('abs','abs',(.435,.418,.364),.463,.023,.287,.00036,.252)
    skin('keycaps','keycap',(.048,.056,.061),.379,.03,.185,.00027,.224)
    skin('piping','nylon',(.174,.159,.123),.512,.01,.153,.00033,.438)
    skin('canopy','fabric',(.031,.038,.043),.543,.018,.411,.00061,.495)
    skin('spruce','fabric',(.027,.076,.069),.473,.018,.416,.00061,.49)
    skin('claret','scuff',(.224,.054,.043),.34,.033,1.117,.00091,.288,.21)
    skin('escutcheon','brassPull',(.315,.209,.101),.289,.73,.319,.00034,.521,.164)
    skin('drywall','paint',(.421,.421,.38),.74,.005,2.05,.00109,.247)
    skin('cove','rubber',(.046,.047,.044),.46,.014,.88,.0007,.39)
    skin('workfloor','groundSlate',(.23,.22,.187),.371,.079,2.515,.0028,.478,.27)
    skin('door','steelDoor',(.162,.217,.197),.403,.24,1.528,.00027,.234,.291)
    # The steel survey includes the folded side edges. Lay the pigment and
    # relief out on the closed leaf itself. Downwash remains world registered.
    painted=out['door']
    painted['fitted_source']='steelDoor'
    tree=painted.node_tree
    im=next(n for n in tree.nodes if n.type=='TEX_IMAGE')
    im.projection='FLAT'
    im.extension='EXTEND'
    coord=next(n for n in tree.nodes if n.type=='TEX_COORD')
    tree.links.new(coord.outputs['UV'],im.inputs['Vector'])
    for n in tree.nodes:
        if n.label=='Microroughness':
            n.inputs[3].default_value=.473
            n.inputs[4].default_value=.342
    skin('mat','matting',(.048,.047,.049),.573,.036,.828,.0044,.78,.34)
    skin('isolation','conduit',(.027,.028,.031),.41,.045,.558,.00083,.546,.38)
    skin('phone','steel',(.356,.381,.392),.239,.81,.264,.00027,.29,.48)
    skin('seat',scan('textileSeat','chair'),(.074,.076,.079),.63,.02,.751,.0016,.59)
    skin('screen','screen',(.017,.025,.034),.13,.185,.521,.00023,.11,.77)
    skin('stone',scan('intakeStone','porcelain'),(.644,.587,.503),.247,.11,1.74,.00072,.22,.24)
    skin('brass',scan('brassPull','drawnCopper'),(.457,.282,.116),.27,.76,.373,.00044,.59,.27)
    skin('paper','paper',(.716,.71,.685),.7,.005,.527,.00022,.27)
    dry={}
    for name,mat in out.items():
        if name in ('powder','black','graphite','rubber','steel','grille','panel','alum','iron','zinc'):
            # Same families of fittings on the dry side of the curtain wall.
            # Keep their grain and handling wear. Strip off the outdoor water coat.
            indoors=mat.copy()
            indoors.name='EXT · Interior '+name
            indoors.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.024
            wear_layer(indoors,name,dry=True)
            dry['dry_'+name]=indoors
        wear_layer(mat,name)
        deposition(mat,name)
        if name=='glass':
            tree=mat.node_tree
            rough=tree.nodes.get('Principled BSDF').inputs['Roughness']
            tune=tree.nodes.new('ShaderNodeMath')
            tune.operation='MULTIPLY'
            tune.location=(161,-271)
            tune.inputs[1].default_value=.424
            tree.links.new(rough.links[0].from_socket,tune.inputs[0])
            tree.links.new(tune.outputs[0],rough)
    # The fan bells weather differently from fresh clamp bands. Retain the
    # galvanized finish and all four image inputs, but dampen the sharp
    # clearcoat return where curved sheet faces the overcast sky.
    aged=out['zinc'].copy()
    aged.name='EXT · fan collar zinc'
    tree=aged.node_tree
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Coat Weight'].default_value=.178
    for key,minimum in (('Roughness',.364),('Coat Roughness',.243)):
        inp=bs.inputs[key]
        node=tree.nodes.new('ShaderNodeMath')
        node.operation='MAXIMUM'
        node.inputs[1].default_value=minimum
        tree.links.new(inp.links[0].from_socket,node.inputs[0])
        tree.links.new(node.outputs[0],inp)
    out['fanZinc']=aged
    out.update(dry)
    out['pad']=instrument('Access · pad',out['gateKey'],'readerPad',.814)
    out['keyPrint']=instrument('Counter keyboard',out['keycaps'],'serviceKeycaps',.85)
    out['capWear']=instrument('Counter function key',out['keycaps'],'fingerCap',.73)
    out['dial']=instrument('Gauge enamel',out['porcelain'],'gaugeFace',.786)
    return out


def audit(scene):
    """Reject unassigned surfaces and disconnected or missing scans at shot construction."""
    inspected=set()
    sources=set()
    for obj in scene.objects:
        if obj.type not in {'MESH','CURVE','FONT','SURFACE'}:continue
        if obj.type=='FONT':raise ValueError('Unexpected signage: '+obj.name)
        if not obj.material_slots:raise ValueError('No material on '+obj.name)
        for slot in obj.material_slots:
            mat=slot.material
            if not mat:raise ValueError('Unassigned surface on '+obj.name)
            if mat in inspected:continue
            inspected.add(mat)
            tree=mat.node_tree
            sink=next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL' and n.is_active_output)
            if not sink.inputs['Surface'].is_linked and sink.inputs['Volume'].is_linked and mat.name=='EXT · Suspended water':
                continue
            reachable=set()
            def visit(n):
                if n in reachable:return
                reachable.add(n)
                for inp in n.inputs:
                    for edge in inp.links:visit(edge.from_node)
            visit(sink)
            files={Path(bpy.path.abspath(n.image.filepath)).resolve() for n in reachable if n.type=='TEX_IMAGE' and n.image}
            expected=SCANS/(mat.get('physical_source','')+'.png')
            detail=SCANS/(mat.get('wear_source','')+'.png')
            if len(files)<2 or not {expected.resolve(),detail.resolve()}<=files:
                raise ValueError('Expected different primary and secondary scans: '+mat.name)
            mat['image_sources']=' '.join(sorted(f.stem for f in files))
            for f in files:
                if f!=(SCANS/f.name).resolve() or not f.is_file():raise FileNotFoundError(f)
                sources.add(f.stem)
            bs=tree.nodes.get('Principled BSDF')
            if bs:
                for key in ('Base Color','Normal','Roughness'):
                    if not bs.inputs[key].is_linked:raise ValueError('Missing '+key+' for '+mat.name)
    scene['exterior_surface_sources']=' '.join(sorted(sources))
    scene['exterior_surface_sizes']=' '.join(f'{name}={w}x{h}' for name,path,(w,h) in SCANS.inspect(sorted(sources)))
    scene['exterior_small_sources']=' '.join(name for name,path,(w,h) in SCANS.inspect(sorted(sources)) if min(w,h)<2160 or max(w,h)<3840)
    scene['exterior_staged']=SCANS.native
    print('Surface audit',len(inspected),'materials including atmosphere,',len(sources),'generated files',scene['exterior_surface_sources'],flush=True)

def wear_layer(mat,name,dry=False):
    """A second independent production image drives deposits, roughness and fine relief."""
    if name.startswith('cast'):
        file,scale,shade,relief=('concrete',1.97,.23,.0016)
    else:
        file,scale,shade,relief={
            'slab':('floorWear',1.34,.34,.002),
            'asphalt':(scan('rainImpact','floorWear'),1.25,.105,.0013),
            'mark':('asphalt',2.35,.47,.0038),
            'white':('asphalt',2.35,.37,.0038),
            'water':('asphalt',2.35,.37,.00056),
            'hose':('grime',.524,.339,.00021),
            'tie':('fabric',.108,.263,.00041),
            'reflector':('scuff',.296,.299,.00017),
            'gateArm':('downwash',1.468,.34,.00063),
            'safety':('scuff',.727,.33,.00067),
            'red':('scuff',.792,.31,.00063),
            'porcelain':('residue',.396,.22,.00019),
            'powder':(scan('downwash','ventDust'),2.5,.43,.0015),
            'panel':(scan('downwash','grime'),2.41,.34,.00067),
            'graphite':(scan('downwash','grime'),2.55,.37,.00084),
            'black':('residue',.66,.265,.00075),
            'rubber':('grime',.61,.26,.0015),
            'steel':('swirls',.53,.21,.00047),
            'alum':('scuff',.62,.162,.00054),
            'zinc':(scan('agedGalv','grime'),1.02,.39,.0016),
            'iron':(scan('agedGalv','zinc'),1.02,.27,.0013),
            'chrome':('fingerprint',.291,.14,.00016),
            'grille':('ventDust',1.21,.52,.0015),
            'fins':('ventDust',.96,.62,.0021),
            'birch':('varnish',.94,.2,.00047),
            'walnut':('varnish',1.133,.25,.00063),
            'bark':('ventDust',.653,.57,.0052),
            'forestfloor':('grime',1.591,.637,.0295),
            'fern':('rain',.24,.107,.00032),
            'fir':('wood',.38,.21,.0015),
            'moss':('ventDust',.43,.32,.0011),
            'fleet':(scan('fleetGrime','grime'),2.27,.378,.00029),
            'tinted':('glass',.556,.235,.00022),
            'hazard':('plexi',.195,.15,.00021),
            'drops':('glass',.148,.039,.000012),
            'glass':('glass',.593,.117,.0001),
            'dull':('screen',.714,.114,.00037),
            'exit':('plexi',.199,.12,.00023),
            'fluor':('rain',.971,.114,.00044),
            'lamp':('plexi',.638,.17,.00029),
            'amber':('rain',.681,.119,.00039),
            'beacon':('plexi',.314,.14,.00027),
            'honey':('rain',.337,.117,.00021),
            'iceCell':('rain',.349,.114,.00022),
            'milk':('ventDust',.447,.197,.00012),
            'sodiumLens':('rain',.373,.104,.00013),
            'rubyLens':('rain',.276,.073,.00011),
            'ceramicCup':('coffeeRings',.184,.207,.00028),
            'vanDeck':('grime',.731,.527,.00115),
            'pull':('fingerprint',.239,.142,.000114),
            'tread':('asphalt',.373,.384,.0012),
            'boot':('rubber',.079,.237,.00035),
            'tripTrim':('mechanic',.29,.33,.00043),
            'gateKey':('fingerprint',.174,.28,.00018),
            'grit':('agedGalv',.764,.29,.00072),
            'brew':('coffeeRings',.284,.064,.000012),
            'stain':('coffee',.148,.383,.000097),
            'abs':('scuff',.447,.196,.00016),
            'keycaps':('fingerprint',.147,.164,.000093),
            'piping':('fabric',.283,.261,.00014),
            'canopy':('nylon',.113,.253,.00012),
            'spruce':('nylon',.114,.271,.00012),
            'claret':('vinyl',.769,.274,.00036),
            'escutcheon':('fingerprint',.329,.17,.0001),
            'drywall':('residue',.862,.128,.00011),
            'cove':('floorWear',.728,.387,.00039),
            'workfloor':('floorWear',1.316,.43,.00093),
            'door':('downwash',2.198,.167,.00021),
            'mat':('floorWear',.842,.462,.00335),
            'isolation':('rubber',.524,.177,.00051),
            'phone':('fingerprint',.22,.215,.00011),
            'seat':('fabric',.349,.226,.00041),
            'screen':('fingerprint',.33,.12,.00005),
            'stone':('residue',.374,.152,.00018),
            'brass':('swirls',.273,.16,.00021),
            'paper':('residue',.216,.106,.00013)
        }[name]
    if dry and file in ('downwash','agedGalv','grime'):
        file,scale,shade,relief='residue',.76,.176,.00022
    mat['wear_source']=file
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    link=tree.links.new
    def make(name,x,y):
        n=tree.nodes.new('ShaderNode'+name)
        n.location=(x,y)
        return n
    coord=next(n for n in tree.nodes if n.type=='TEX_COORD')
    scan_node=make('TexImage',-1110,-1340)
    scan_node.image=load(file)
    scan_node.projection='BOX'
    scan_node.projection_blend=.21
    scan_node.label='Secondary wear · '+file
    v=make('VectorMath',-1381,-1340)
    v.operation='MULTIPLY'
    w,h=SCANS.size(file)
    source_aspect(tree,v,w/h,scale,-2281,-1455)
    link(coord.outputs['Object'],v.inputs[0])
    if file=='fleetGrime':
        for edge in list(v.inputs[1].links):tree.links.remove(edge)
        # A single wheel-spray line above the sill, clean paint to the roof.
        v.inputs[1].default_value=(1/3.6,1/3.6,1/2.025)
        offset=make('VectorMath',-1381,-1580)
        offset.operation='ADD'
        offset.inputs[1].default_value=(0,0,-.124)
        link(v.outputs[0],offset.inputs[0])
        top=make('VectorMath',-1381,-1781)
        top.operation='MINIMUM'
        top.inputs[1].default_value=(1024,1024,.97)
        link(offset.outputs[0],top.inputs[0])
        link(top.outputs[0],scan_node.inputs[0])
    else:
        link(v.outputs[0],scan_node.inputs[0])
    luma=make('RGBToBW',-824,-1340)
    link(scan_node.outputs[0],luma.inputs[0])
    mean,sd=materials.stats(file)
    def normalize(a,b,y):
        r=make('MapRange',-624,y)
        for i,f in enumerate([mean-2.15*sd,mean+2.15*sd,a,b],1):
            r.inputs[i].default_value=f
        link(luma.outputs[0],r.inputs[0])
        return r.outputs[0]
    albedo=bs.inputs['Base Color']
    tint=make('VectorMath',-260,-1082)
    tint.operation='SCALE'
    link(albedo.links[0].from_socket,tint.inputs[0])
    link(normalize(1-shade,1+shade*.57,-1207),tint.inputs[3])
    link(tint.outputs[0],albedo)
    if bs.inputs['Emission Color'].is_linked:
        link(tint.outputs[0],bs.inputs['Emission Color'])
    rough=bs.inputs['Roughness']
    gloss=make('Math',-271,-1410)
    gloss.operation='ADD'
    gloss.use_clamp=True
    link(rough.links[0].from_socket,gloss.inputs[0])
    scale=min(.098,rough.default_value*.42)
    if name in ('door','fleet'):scale*=.53
    link(normalize(-scale*.71,scale,-1460),gloss.inputs[1])
    link(gloss.outputs[0],rough)
    if name not in ('asphalt','drops'):
        coat=bs.inputs['Coat Roughness']
        if bs.inputs['Coat Weight'].default_value>0:
            if name in ('door','fleet'):link(normalize(.149,.223,-1971),coat)
            else:link(normalize(.079,.224,-1971),coat)
    bump=make('Bump',-224,-1678)
    bump.inputs['Strength'].default_value=.224
    bump.inputs['Distance'].default_value=relief
    normal=bs.inputs['Normal']
    link(normal.links[0].from_socket,bump.inputs['Normal'])
    link(normalize(0,1,-1698),bump.inputs['Height'])
    link(bump.outputs[0],normal)
    if name=='asphalt' or bs.inputs['Coat Weight'].default_value>0:
        link(bump.outputs[0],bs.inputs['Coat Normal'])

def deposition(mat,name):
    """Rain streaks on exposed sides, splash near grade, abrasive dust in hand contact zones."""
    tree=mat.node_tree
    link=tree.links.new
    bs=tree.nodes.get('Principled BSDF')
    def new(node,x,y):
        n=tree.nodes.new('ShaderNode'+node)
        n.location=(x,y)
        return n
    def setin(sock,v):
        if isinstance(v,(int,float,tuple)):sock.default_value=v
        else:link(v,sock)
    def op(kind,a,b,x,y):
        n=new('Math',x,y)
        n.operation=kind
        setin(n.inputs[0],a)
        setin(n.inputs[1],b)
        return n.outputs[0]
    def remap(source,lo,hi,a,b,x,y):
        n=new('MapRange',x,y)
        for i,v in enumerate((source,lo,hi,a,b)):setin(n.inputs[i],v)
        return n.outputs[0]
    def deposit(file,mode,scale,amp,y):
        coords=new('NewGeometry',-2380,y)
        xyz=new('SeparateXYZ',-2110,y)
        link(coords.outputs['Position'],xyz.inputs[0])
        z=xyz.outputs['Z']
        if mode=='splash':
            mask=remap(z,.067,1.528,.92,.0,-1870,y)
        elif mode=='contact':
            rel=op('SUBTRACT',z,1.466,-1880,y)
            mask=remap(op('ABSOLUTE',rel,.0,-1660,y),.033,.596,1.,.09,-1450,y)
        else:
            normal=new('SeparateXYZ',-2100,y-331)
            link(coords.outputs['Normal'],normal.inputs[0])
            angle=op('ABSOLUTE',normal.outputs['Z'],.0,-1880,y-330)
            mask=remap(angle,.217,.93,1.,.091,-1650,y-329)
        tex=new('TexImage',-1170,y)
        tex.image=load(file)
        tex.label=mode+' · '+file
        tex.projection='BOX'
        tex.projection_blend=.21
        vec=new('VectorMath',-1420,y-339)
        vec.operation='MULTIPLY'
        w,h=SCANS.size(file)
        source_aspect(tree,vec,w/h,scale,-2838,y-571)
        link(coords.outputs['Position'],vec.inputs[0])
        link(vec.outputs[0],tex.inputs['Vector'])
        gray=new('RGBToBW',-906,y)
        link(tex.outputs[0],gray.inputs[0])
        mean,sd=materials.stats(file)
        signal=remap(gray.outputs[0],mean-.249*sd,mean+2.02*sd,0.,amp,-737,y)
        amount=op('MULTIPLY',signal,mask,-521,y)
        color=bs.inputs['Base Color']
        blend=new('MixRGB',-266,y)
        target={'rain':(.036,.058,.071,1),'contact':(.22,.206,.163,1),'splash':(.108,.084,.061,1)}
        blend.inputs[2].default_value=target[mode]
        link(amount,blend.inputs[0])
        link(color.links[0].from_socket,blend.inputs[1])
        link(blend.outputs[0],color)
        rough=bs.inputs['Roughness']
        change=op('MULTIPLY',amount,-.47 if mode=='rain' else .656,-507,y-188)
        base=rough.links[0].from_socket
        total=op('ADD',base,change,-248,y-249)
        link(op('MAXIMUM',total,.057,-41,y-234),rough)
        if mode=='rain':
            bump=new('Bump',-173,y-455)
            bump.inputs['Distance'].default_value=.0014 if name in ('fleet','door') else .0037
            bump.inputs['Strength'].default_value=.31
            link(amount,bump.inputs['Height'])
            link(bs.inputs['Normal'].links[0].from_socket,bump.inputs['Normal'])
            link(bump.outputs[0],bs.inputs['Normal'])
            link(bump.outputs[0],bs.inputs['Coat Normal'])
    if name.startswith('cast') or name in ('door','zinc','iron','powder','safety','slab','steel','graphite','panel','red'):
        deposit('grime','splash',1.136,.34,-2465)
    if name in ('gateKey','phone','pull','chrome','screen'):
        deposit('swirls','contact',.462,.133,-2481)
    if name in ('powder','panel','fleet','graphite','safety','zinc','door','phone','black','steel','alum','tripTrim','red','rubber','brass','pull','gateArm','reflector'):
        deposit('rain','rain',.951,.094 if name in ('fleet','door') else .173,-3423)

def instrument(name,backing,file,weight):
    """A fitted instrument surface retains the backing's independent microtexture."""
    m=backing.copy()
    m.name='EXT · '+name
    m['instrument_source']=file
    tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    link=tree.links.new
    n=tree.nodes.new('ShaderNodeTexImage')
    n.location=(-1184,-4250)
    n.image=load(file,True)
    n.extension='EXTEND'
    n.label='Integral controls · '+file
    mix=tree.nodes.new('ShaderNodeMixRGB')
    mix.location=(-677,-4250)
    mix.inputs[0].default_value=weight
    base=bs.inputs['Base Color']
    link(base.links[0].from_socket,mix.inputs[1])
    link(n.outputs[0],mix.inputs[2])
    link(mix.outputs[0],base)
    bump=tree.nodes.new('ShaderNodeBump')
    bump.location=(-449,-4521)
    bump.inputs['Distance'].default_value=.000094
    bump.inputs['Strength'].default_value=.5
    normal=bs.inputs['Normal']
    link(n.outputs[0],bump.inputs['Height'])
    link(normal.links[0].from_socket,bump.inputs['Normal'])
    link(bump.outputs[0],normal)
    return m

def source_aspect(tree,mult,ratio,scale,x,y):
    """Horizontal faces use the short image dimension on Y, walls on Z."""
    if abs(ratio-1.)<.0001:
        mult.inputs[1].default_value=(1/scale,)*3
        return
    def make(kind,a,b):
        n=tree.nodes.new('ShaderNode'+kind)
        n.location=(x+a,y+b)
        return n
    uv=next(n for n in tree.nodes if n.type=='TEX_COORD')
    z=make('SeparateXYZ',-196,0)
    link=tree.links.new
    link(uv.outputs['Normal'],z.inputs[0])
    vertical=make('Math',-3,0)
    vertical.operation='ABSOLUTE'
    link(z.outputs['Z'],vertical.inputs[0])
    f=make('MapRange',219,0)
    f.interpolation_type='SMOOTHERSTEP'
    f.inputs[1].default_value=.58
    f.inputs[2].default_value=.786
    f.inputs[3].default_value=1/scale
    f.inputs[4].default_value=ratio/scale
    link(vertical.outputs[0],f.inputs[0])
    size=make('CombineXYZ',471,0)
    size.inputs[0].default_value=1/scale
    size.inputs[2].default_value=ratio/scale
    link(f.outputs[0],size.inputs[1])
    link(size.outputs[0],mult.inputs[1])
