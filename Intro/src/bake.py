exec(open('src/camera.py').read())
for a in b.data.actions:
 for sl in a.slots:
  for layer in a.layers:
   for st in layer.strips:
    bag=st.channelbag(sl)
    if bag:
     for fc in bag.fcurves:
      for k in fc.keyframe_points:k.interpolation='LINEAR'
s.frame_set(49)
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Kestrel.blend'),compress=True)
if sys.argv[1:]:
 exec(open('src/draw.py').read());go()
