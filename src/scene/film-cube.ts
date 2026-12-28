import data from './agx.rgb?raw'
import {handle,type GL} from './assets.ts'

// Blender's AgX, Medium High Contrast and sRGB display. The inline
// texture keeps this grade available before the first frame and offline.
// Regenerate with tools/film-grade.py and the studio's OCIO config.
export function filmCube(gl:GL){
  const size=33,bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  if(bytes.length!==size**3*3)throw Error('Incomplete AgX colour table')
  const target=gl.TEXTURE_3D,cube=handle(gl)
  gl.bindTexture(target,cube)
  const align=gl.getParameter(gl.UNPACK_ALIGNMENT)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.texImage3D(target,0,gl.RGB8,size,size,size,0,gl.RGB,gl.UNSIGNED_BYTE,bytes)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,align)
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])
    gl.texParameteri(target,axis,gl.CLAMP_TO_EDGE)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.bindTexture(target,null)
  return cube
}
