"""A second, independent photographed finish. Keep polish separate from pigment
and bump. In particular a greasy print should never deform the silhouette."""
from materials import b,stats,library

def second(m,name,span=.25,strength=.063,projection='BOX',coord=None):
 if not m or not m.node_tree: raise ValueError('Expected a material with a node tree')
 tree=m.node_tree;link=tree.links.new
 bs=tree.nodes.get('Principled BSDF')
 def node(kind,x,y,label):
  n=tree.nodes.new('ShaderNode'+kind)
  n.location=(x,y);n.label=label
  return n
 m['finish_layers']=','.join(filter(None,[m.get('finish_layers',''),name]))
 m['finish_source']=name
 m['finish_span']=span
 m['finish_amount']=strength
 path=library/(name+'.png')
 if not path.exists():raise FileNotFoundError(path)
 # Never reassign the colorspace of an sRGB albedo in the same scene.
 image=next((im for im in b.data.images if im.filepath==str(path.resolve()) and im.colorspace_settings.name=='Non-Color'),None)
 if image is None:
  image=b.data.images.load(str(path.resolve()),check_existing=False)
  image.colorspace_settings.name='Non-Color'
  image.alpha_mode='NONE'
 y=-1080-388*m['finish_layers'].count(',')
 if coord is None:coord=node('TexCoord',-1914,y,'Object space, bonded to the substrate').outputs['Object']
 mapping=node('VectorMath',-1700,y,'Finish dimensions in metres');mapping.operation='SCALE'
 mapping.operation='MULTIPLY'
 extent=1./max(span,.0001)
 aspect=image.size[0]/image.size[1]
 mapping.inputs[1].default_value=(extent,extent,extent*aspect)
 link(coord,mapping.inputs[0])
 shift=node('VectorMath',-1480,y,'Offset the polishing grain from the substrate');shift.operation='ADD'
 shift.inputs[1].default_value=(.412,.17,.765)
 link(mapping.outputs[0],shift.inputs[0])
 im=node('TexImage',-1252,y,name+'    /    separate roughness image')
 im.image=image;im.projection=projection;im.projection_blend=.33;im.interpolation='Linear'
 link(shift.outputs['Vector'],im.inputs['Vector'])
 gray=node('RGBToBW',-919,y,'Monochrome finish');link(im.outputs[0],gray.inputs[0])
 mean,sd=stats(name)
 adjust=node('MapRange',-712,y,'Relative spread of specular reflections')
 for i,t in enumerate([mean-2.58*sd,mean+2.58*sd,strength,-strength]):adjust.inputs[i+1].default_value=t
 link(gray.outputs[0],adjust.inputs[0])
 rough=bs.inputs['Roughness']
 combine=node('Math',-455,-821,'Base roughness + handling');combine.operation='ADD'
 if rough.is_linked:link(rough.links[0].from_socket,combine.inputs[0])
 else:combine.inputs[0].default_value=rough.default_value
 link(adjust.outputs[0],combine.inputs[1])
 limit=node('Clamp',-241,-857,'Bounded roughness')
 limit.inputs[1].default_value=.038;limit.inputs[2].default_value=.98
 link(combine.outputs[0],limit.inputs[0]);link(limit.outputs[0],rough)
 if bs.inputs['Coat Weight'].default_value>0:
  link(limit.outputs[0],bs.inputs['Coat Roughness'])
 return limit.outputs[0]
