"""Simple Blender drivers. No Python execution needed on reopen."""
def drive(target,path,inputs,expression):
 d=target.driver_add(path).driver
 d.type='SCRIPTED'
 for label,ob,prop in inputs:
  var=d.variables.new();var.name=label;var.type='SINGLE_PROP';t=var.targets[0];t.id=ob;t.data_path=prop
 d.expression=expression
 return d
def states(off,on,inputs,condition):
 for o,expr in [(off,condition),(on,'not ('+condition+')')]:
  o['run_by']='Status     /     '+inputs[0][1].name
  for path in ['hide_render','hide_viewport']:drive(o,path,inputs,expr)
