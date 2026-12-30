// Sample a small, independently depth-tested grid to request native plates.
// Keep the window's rain in A and the object behind it in RGB.
@fragment fn request(input: Face) -> @location(0) vec4f {
  let wet = batch.state.x==1.;
  let layer = i32(input.tag.x)&2047;
  let uv = input.chartFilm.xy;
  let coords = select(uv,uv*1.09225+.955,wet);
  let a = length(dpdx(coords)*scene.detail.y);
  let b = length(dpdy(coords)*scene.detail.z);
  let size = max(min(a,b),max(a,b)*.214)*scene.atlas.z;
  let weight = 1.-smoothstep(.39,1.24,size);
  if(wet && layer!=115){discard;}
  if(weight<.002 || (!wet && (layer==0 || (layer>=112 && layer<128)))){return vec4f(0.);}
  let base = select(fract(coords),clamp(uv,vec2f(0.),vec2f(.999999)),layer>=128 && layer<1024);
  let tile = vec2i(select(base,base.yx,input.tag.y<0.)*vec2f(6.,4.));
  let n = 1+tile.x+tile.y*6;
  if(wet){
    let band = i32(weight*10.+.5);
    return vec4f(0.,0.,0.,select(0.,f32(n+(band-1)*24)/255.,band>0));
  }
  let id = layer*24+n;
  return vec4f(f32(id&255)/255.,f32(id>>8u)/255.,weight,1.);
}
