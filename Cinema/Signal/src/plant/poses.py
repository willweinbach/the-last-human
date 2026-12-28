"""Key every physical property before exposure for intra-frame motion blur."""
import bpy

def insert(target,prop,frame):
    target.keyframe_insert(data_path=prop,frame=frame)

def animate(scene,cam,rig,direct,shot):
    for f in range(1,scene.frame_end+1):
        direct(shot,f,cam,rig)
        insert(cam,'location',f)
        insert(cam,'rotation_euler',f)
        insert(cam.data,'lens',f)
        insert(cam.data.dof,'focus_distance',f)
        insert(cam.data.dof,'aperture_fstop',f)
        if shot=='grid':
            phases,safety=rig
            for body,coils,pilot,spill in phases:
                insert(body,'location',f)
                for spring in coils: insert(spring,'value',f)
                insert(pilot,'default_value',f)
                insert(spill.data,'energy',f)
            insert(safety.data,'energy',f)
        else:
            cover,channels,(beacon,streak)=rig
            insert(cover,'rotation_euler',f)
            for dots,base,spill in channels:
                insert(dots,'default_value',f)
                insert(base,'default_value',f)
                insert(spill.data,'energy',f)
            insert(beacon.data,'energy',f)
            insert(streak,'location',f)
    scene.frame_set(1)
    # Preserve the exact authored poses and stop overshoot at the ends.
    for action in bpy.data.actions:
        for layer in action.layers:
            for strip in layer.strips:
                for channelbag in strip.channelbags:
                    for curve in channelbag.fcurves:
                        for k in curve.keyframe_points:
                            k.interpolation='LINEAR'
