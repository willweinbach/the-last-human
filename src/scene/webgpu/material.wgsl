
@fragment fn shade(input: Face, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let faceTag = input.tag;
  let wp = input.pointMetal.xyz;
  let N = input.normalLight.xyz;
  let tex = input.chartFilm.xy;
  let deposit = input.chartFilm.zw;
  let bakedCoord = input.chartEdges.xy;
  let tileSide = input.chartEdges.zw;
  let corner = input.energy;
  let tint = input.tint;
  let layer = i32(faceTag.x)&2047;
  // Decode finishSlot from the original flat word. The vertex stage
  // already applied physical span to the object-space deposition UVs.
  var mat: vec4f = vec4f(floor(faceTag.w),faceTag.yz,fract(faceTag.w)*64.);
  const LETTERS: i32 = 112;
  const DISPLAY: i32 = 113;
  const AMBIENT: i32 = 114;
  const WINDOW: i32 = 115;
  const SKY: i32 = 116;
  var sight: vec3f = scene.eyeTime.xyz-wp;
  var dist: f32 = max(.003,length(sight));
  // Preserve more print and surface detail at a distance without adding
  // texture samples. Keep close-ups and the half-resolution mirror stable.
  var detailBias: f32 = select(0.,-.4*smoothstep(1.6,7.5,dist),i32(scene.failure.w)==0);
  var view: vec3f = sight/dist;
  var n0: vec3f = normalize(N)*(select(-1.,1.,front));
  var n: vec3f = n0;
  var pigment: f32 = 0.;
  var base: vec3f = tint.rgb;
  var metal: f32 = input.pointMetal.w;
  var rough: f32 = tint.a;
  var light: f32 = input.normalLight.w*16.;
  var alpha: f32 = 1.;
  var trim: f32 = 0.;
  var metalLoss: f32 = .71;
  var floorTile: bool = false;
  // Carry the shadow with the moving contact between poses. Fade
  // displacement to zero near the fixed collars at both ends.
  var irradianceCoord: vec2f = bakedCoord;
  var travel: f32 = 0.;
  if(tileSide.x>1.5){
    travel=corner.y*smoothstep(0.,.34,min(corner.x,1.-corner.x));
    irradianceCoord.y+=tileSide.y*travel;
  }
  var ir: vec4f = textureSample(uIrradiance,trilinear,irradianceCoord);
  var pix: vec2f = irradianceCoord*vec2f(textureDimensions(uIrradiance));
  var deriv: vec2f = fwidth(pix);
  var weighted: f32 = step(.01,pix.x)*(1.-smoothstep(1.75,4.2,max(deriv.x,deriv.y)));
  // E[|N|²] - |E[N]|² vanishes on one plane. Across a bevel it is
  // the sum of squared normal differences times the two corner weights.
  // Never mix unrelated atlas addresses. Tile UVs are nonnegative, and
  // moving contact strips still override transport below.
  var bend: f32 = -tileSide.y-dot(N,N);
  weighted*=step(0.,tileSide.x)*(1.-step(.00001,bend));
  var transport: vec4f = mix(corner,ir,weighted);
  if(tileSide.x>1.5){
    transport=ir;
    if(tileSide.y>.0001){transport=mix(ir,textureSample(uIrradiance,trilinear,irradianceCoord+vec2f(.125,-travel)),tileSide.y);}
  }
  // A fixed shadow under the 12.8 mm feed roller. Evaluate in world space
  // so the penumbra stays at the mouth as the sheet glides onto the tray.
  if(batch.state.y!=0.&&n0.y>=0.){
    var outfeed: f32 = smoothstep(-.001,.012,wp.z-batch.state.y);
    transport=mix(transport,mix(scene.paperEdge,scene.paperFace,n0.y),outfeed);
  }
  var flux: vec3f = decoded(transport.rgb);
  var sunlight: f32 = clamp((transport.a-.1)/.9,0.,1.);
  // Multi-bounce return: the corner path has no chart footprint to
  // gather indirect light. Use the visibility channel and a monotone
  // roll-off. Do not key this on screen distance or mip selection.
  var brightness: f32 = dot(flux,vec3f(.2126,.7152,.0722));
  var space: f32 = smoothstep(.002,.16,sunlight+brightness);
  var scatter: f32 = mix(0.131,0.041,step(0.,tileSide.x));
  flux+=vec3f(.98,1.,1.04)*scatter*exp2(-9.*brightness)*mix(.58,1.,space);
  var panelUV: vec2f = tex;
  if(layer<LETTERS||layer>=1024){
    var key: vec3f = vec3f(tex,mat.x);
    var scan: vec3f = textureSampleBias(uBase,repeatFilter,key.xy,i32(key.z),detailBias).rgb;
    var detail: vec3f = textureSampleBias(uDetail,repeatFilter,key.xy,i32(key.z),.4*detailBias).rgb;
    closeView(tex,false,&scan,&detail,layer,faceTag);
    // Source chroma belongs to the measured sheet. Neutral scans, fitted
    // artwork, emissive displays and printed labels have no such correction.
    var span: f32 = max(scan.r,max(scan.g,scan.b))-min(scan.r,min(scan.g,scan.b));
    pigment=smoothstep(.30,.45,span);
    scan*=abs(mat.y);
    // The deposition image affects specular spread independently of relief.
    var film: vec3f = detailAt(deposit,floor(mat.z));
    var wear: f32 = clamp((film.b-128./255.)*mat.w,-1.,1.)*fract(mat.z);
    rough=clamp(rough+(detail.z-.502)*.81+wear,.059,.975);
    var slope: vec2f = (detail.xy*2.-1.)*.67;
    n=surfaceNormal(wp,slope,n0,tex);
    if(metal>.22&&rough<.74&&dist<4.6){
      var p: vec2f = vec2f(wp.x+wp.z*.83,wp.y+wp.z*.62)*4.03;
      var polish: f32 = fabric(p,scene.touch.x).r-.734;
      rough=clamp(rough+polish*.43*(1.-smoothstep(2.,4.6,dist)),.069,.94);
    }
    base*=scan;
    if(wp.y<.018&&n0.y>.965){
      var seal: i32 = i32(faceTag.x)>>16u;
      if(seal<2){
        // Integrate the gasket across the actual sample footprint. Sub-pixel
        // joints still have the correct weight at the end of a 26 m aisle.
        var uvWidth: vec2f = max(fwidth(tileSide),vec2f(.00000001));
        var scale: vec2f = uvWidth/max(fwidth(wp.xz),vec2f(.0000001));
        var band: vec2f = (select(.00135,.002,seal==1))*scale;
        var m: vec2f = .5*uvWidth;
        var gap: vec2f = min(tileSide,1.-tileSide);
        var cover: vec2f = clamp((min(gap+m,band)-max(gap-m,-band))/uvWidth,vec2f(0.),vec2f(1.));
        trim=max(cover.x,cover.y);
        floorTile=true;
      }
      var flooruv: vec2f = wp.xz*.417+vec2f(.23,.37);
      var grime: f32 = fabric(flooruv,scene.wear.x).r-.735;
      var tracks: f32 = fabric(wp.xz*.79,scene.touch.z).r-.734;
      // Scrub marks run mostly parallel to the aisle. Let trolley wheels cut
      // across the buffed surface at doorways, without turning it into a pattern.
      var turn: f32 = 1.-smoothstep(.42,1.34,abs(abs(wp.z)-6.6));
      var aisle: f32 = 1.-smoothstep(1.28,2.28,abs(wp.x));
      var uvA: vec2f = (wp.xz+vec2f(.14*sin(wp.z*.714),0.))*vec2f(.47,.34)+vec2f(.49,.37);
      var uvB: vec2f = wp.zx*vec2f(.59,.38)+vec2f(.61,.08);
      var wearA: f32 = fabric(uvA,scene.atlas.w).r-.734;
      var wearB: f32 = fabric(uvB,scene.atlas.w).r-.734;
      var wheel: f32 = mix(wearB*.37,wearA,aisle)+turn*wearB*.64;
      rough=clamp(mix(tint.a,rough,.49)+grime*.32+tracks*.46-.39*wheel,.1,.97);
      base*=1.+grime*.31+tracks*.126+min(0.,wheel)*.314;
    }
  }else if(layer>=128){
    // A fitted metal face already carries the pattern of the original
    // surface. Suppress the extra diffuse return on bare metal and keep
    // the response of painted parts, legends and paper.
    metalLoss+=.29*smoothstep(.4,.7,metal);
    var printColor: vec3f = textureSampleBias(uPhotographs,clamped,tex,i32(mat.x),detailBias).rgb;
    var nativeRelief: vec3f = vec3f(128./255.);
    closeView(tex,true,&printColor,&nativeRelief,layer,faceTag);
    var surface: vec3f = detailAt(deposit,floor(mat.z));
    base*=printColor;
    var wear: f32 = clamp((surface.b-128./255.)*mat.w,-1.,1.)*fract(mat.z);
    // Match the film's linear-light finish on fitted photographs.
    // Native relief still supplies the fine normal, independent of polish.
    var reflectance: f32 = dot(toLinear(printColor),vec3f(.2126,.7152,.0722));
    rough=clamp(rough+wear+.072-.177*sat((reflectance-.04)/.56),.078,.978);
    n=surfaceNormal(wp,(surface.rg*2.-1.)*.169,n0,deposit);
    n=surfaceNormal(wp,(nativeRelief.rg-vec2f(128./255.))*.73,n,tex);
  }else if(i32(batch.state.x)!=0&&layer==LETTERS){
    var plate: vec4f = textureSampleBias(uText,clamped,tex,detailBias);
    if(plate.a<.04){return vec4f(0.);
    } // decals have no depth writes
    alpha=plate.a;
    var dots: f32 = fabric(wp.xy*2.+wp.zz,scene.extra.x).r;
    base*=min(plate.rgb/plate.a,vec3f(1.))*(.934+.09*dots);
    rough=.57;
  }else if(i32(batch.state.x)!=0&&layer==SKY){
    // Only transmitted scenery sees the two-surface refractive cone.
    // The angular field stays fixed under a change of lens or resolution.
    var uv: vec2f = vec2f(tex.x,clamp(tex.y,.012,.988));
    var mu: f32 = select(abs(view.z),abs(view.x),abs(batch.grid.y)<.1);
    // Around three source texels at normal incidence. Preserve the tree
    // line between traces of rain, including through the side windows.
    var cone: f32 = .0012*inverseSqrt(max(.39,mu));
    // Panorama uses .974 across pi/2 horizontally and 1.1 per radian
    // vertically. Preserve any larger native pixel footprint.
    var dims: vec2f = vec2f(textureDimensions(uSky));
    var dx: vec2f = dpdx(uv)*dims;
    var dy: vec2f = dpdy(uv)*dims;
    var width2: f32 = max(max(dot(dx,dx),dot(dy,dy)),sq(.62*dims.x*cone));
    var valley: vec4f = textureSampleLevel(uSky,repeatFilter,uv,.5*log2(width2));
    var transmitted: vec3f = toLinear(valley.rgb)*toLinear(tint.rgb)*light*vec3f(.13,.22,.41);
    // Difference between two exposures of the same buildings. Alpha
    // stays one on the storm sky, roof returns and every foreground tree.
    var charge: f32 = clamp((1.-valley.a)*1.0714,0.,1.);
    var circuit: f32 = 1.;
    if(scene.failure.xy.x>=0.){
      // Separate utility circuits along the skyline. Keep a little cold sky
      // behind the buildings when all their windows have gone out.
      var block: f32 = floor(uv.x*36.);
      var at: f32 = select(.015+.24*fract(block*.217),0.,scene.failure.xy.y>.5);
      circuit=1.-smoothstep(at,at+(select(.127,.58,scene.failure.xy.y>.5)),scene.failure.xy.x);
      transmitted=mix(transmitted,vec3f(.002,.004,.008),charge*(1.-circuit));
    }
    transmitted+=vec3f(.94,.75,.51)*toLinear(valley.rgb)*charge*circuit*2.95;
    return vec4f(transmitted*vec3f(.66,.90,.86),1.);
  }else if(i32(batch.state.x)!=0&&layer==WINDOW){
    // A sheltered vertical pane. Long water trails only reach the open
    // parts between mullions. Keep the texture's true horizontal scale.
    var q: vec2f = vec2f(wp.x+wp.z,-wp.y);
    // Exact metric cuts shared by the film, feedback and native samples.
    // Same positive 60,000-step period as the page request.
    var wetUV: vec2f = tex*1.09225+.955;
    var cover: f32 = fabric(q*.285,scene.wear.w).r;
    var film: vec3f = fabric(wetUV,scene.wear.z);
    var slope: vec3f = detailAt(wetUV,scene.wear.z);
    closeView(wetUV,false,&film,&slope,layer,faceTag);
    // The 3.8 m Intake portico spans x = 1 +/- 6.98 m. Back-project
    // the exterior rain vector to its soffit, allowing spray at the edges.
    var exposure: f32 = 1.;
    if(wp.z>22.){
      var fall: f32 = max(0.,3.858-wp.y);
      var edge: f32 = abs(wp.x-1.-.258*fall)-6.98;
      var soft: f32 = .108+.128*fall;
      var spray: f32 = .037+.081*smoothstep(.42,3.45,fall)+.12*(1.-smoothstep(.19,.45,wp.y));
      exposure=mix(spray,1.,smoothstep(-soft,soft,edge));
    }
    var flow: vec4f = runoff(wp,fwidth(q),exposure);
    var rest: f32 = exposure*smoothstep(.08,.54,film.r)*smoothstep(.47,.92,cover)*(1.-.72*flow.w);
    var drop: f32 = max(rest,flow.z*(.73+.14*film.r));
    n=surfaceNormal(wp,(slope.rg*2.-1.)*(.062*exposure+.51*rest)+flow.xy,n0,wetUV);
    rough=mix(.107+.091*drop,.061,flow.z);
    base=vec3f(.41,.5,.595)+drop*.16;
    alpha=.083+.295*drop;
  }else if(layer==117){
    var scaled: vec2f = panelUV*vec2f(1.,3.);
    var id: f32 = clamp(floor(scaled.y),0.,2.);
    var local: vec2f = vec2f(scaled.x,scaled.y-id);
    var grid: vec2f = vec2f(1.,3.);
    var cell: vec2f = vec2f(0.,id);
    if(batch.portrait.x>1.5){
      grid=vec2f(1.);
      cell=vec2f(0.);
    }else if(batch.portrait.x>.5){
      var voice: f32 = select(0.,1.,id==batch.portrait.y);
      var phase: f32 = sin((scene.eyeTime.w*(.32+.017*id)+2.8*id))*batch.portrait.w;
      var frame: f32 = floor(8.+phase*mix(2.9,6.6,voice)+.5)+id*16.;
      cell=vec2f(frame%6.,floor(frame/6.));
      grid=vec2f(6.,8.);
    }
    var dx: vec2f = dpdx(scaled);
    var dy: vec2f = dpdy(scaled);
    if(batch.portrait.x<1.5){
      // Keep the trilinear footprint inside one portrait at grazing angles.
      // Gradients come from continuous coordinates before the guard band.
      var size: vec2f = vec2f(textureDimensions(uCast))/grid;
      var width: f32 = max(1.,max(length(dx*size),length(dy*size)));
      var guard: f32 = min(width,size.y*.06);
      var inset: vec2f = 1.8*guard/size;
      local=clamp(local,inset,1.-inset);
      dx*=guard/width;dy*=guard/width;
    }
    var gain: f32 = select(.914,.98+.21*batch.portrait.z,id==batch.portrait.y);
    var portrait: vec3f = textureSampleGrad(uCast,clamped,(cell+local)/grid,dx/grid,dy/grid).rgb;
    var pebbles: f32 = fabric(local*vec2f(1.77,1.),scene.wear.y).r-.734;
    base=(portrait*gain+vec3f(.011,.022,.026))*(1.+pebbles*.144);
    rough=.236;metal=.094;
  }else{
    // The current console gets a second live draw at 3–6x linear detail.
    // Its smaller real-time representation remains valid everywhere else.
    var grid: vec2f = panelUV*4.;
    var origin: vec2f = floor(grid);
    var index: f32 = dot(origin,vec2f(1.,4.));
    var uv: vec2f = panelUV*scene.panelLayout.xy;
    if(index==scene.panelLayout.z){uv=vec2f(0.,scene.panelLayout.y)+fract(grid)*vec2f(scene.panelLayout.w,scene.panelRows.y);}
    else if(index==scene.panelRows.x){uv=vec2f(0.,scene.panelRows.z)+fract(grid)*vec2f(scene.panelLayout.w,scene.panelRows.w);}
    var displayColor: vec3f = select(textureSampleBias(uMachines,clamped,panelUV,detailBias).rgb,textureSampleBias(uPanels,clamped,uv,detailBias).rgb,layer==DISPLAY);
    var mask: f32 = fabric(panelUV*3.13,scene.wear.y).r;
    base=displayColor*(.944+.081*mask);
    rough=.186+.245*(mask-.74);
    metal=.13;
  }
  if(i32(scene.failure.w)==0&&(i32(batch.state.x)==1||layer==DISPLAY||layer==AMBIENT||layer==117||metal>.64)&&dist<3.46){
    var p: vec2f = vec2f(wp.x+wp.z*.95,wp.y+wp.z*.077)*5.3;
    var print_: f32 = max(.0,fabric(p,scene.touch.y).r-.756);
    var skin: f32 = print_*(1.-smoothstep(1.55,3.46,dist));
    rough+=skin*.81;
    base=mix(base,vec3f(.63,.62,.605),.25*skin);
  }
  if(i32(batch.state.x)==1&&layer!=WINDOW){
    var mark: f32 = fabric((wp.xy+wp.zz)*.79,scene.wear.w).r-.736;
    rough=clamp(rough+mark*.67,.06,.5);
    alpha=.115+mark*.37+.24*pow(1.-abs(dot(view,n)),3.);
  }
  // Two separate interfaces cross the ray. Both are dielectric, including
  // the sheltered surface. Reserve diffuse scattering for water and dirt.
  var firstStrip: i32 = -1;
  if(i32(batch.state.x)==1&&i32(scene.failure.w)==0){
    // Limit the treatment to the two broad faces of the sealed 25.4 mm
    // unit. Interior covers, monitors and the entrance vestibule stay clear.
    if(n0.z>.999&&abs(wp.z+24.0127)<.013){firstStrip=i32(scene.stripBanks.x);}
    if(n0.x>.999&&abs(wp.x+21.0127)<.013){firstStrip=i32(scene.stripBanks.y);}
    if(n0.x< -.999&&abs(wp.x-21.0127)<.013){firstStrip=i32(scene.stripBanks.z);}
    if(n0.z< -.999&&abs(wp.z-22.2127)<.013){firstStrip=i32(scene.stripBanks.w);}
  }
  if(firstStrip>=0){
    var wet: bool = layer==WINDOW;
    var water: f32 = select(0.,sat((alpha-.083)/.295),wet);
    var handling: f32 = select(max(0.,rough-.10),0.,wet);
    var width: f32 = select(.046+min(.017,.04*handling),rough,wet);
    var Np: vec3f = normalize(mix(n0,n,select(.031,1.,wet)));
    var noV: f32 = sat(dot(Np,view));
    var refl: vec3f = reflect(-view,Np);
    var Fp: f32 = fresnel(vec3f(.04167),noV).r;
    var opacity: f32 = min(.99,Fp+.048+.24*water);
    var reflected: vec3f = vec3f(0.);
    if(scene.screen.z>0.){
      // Use the existing room field for soft reflected structure. Limit
      // duplicate lamp energy because the strip image is resolved below.
      var field: vec3f = offScreen(wp,refl,width);
      reflected=min(field,vec3f(.085))*(.67+.33*water)*batch.low.w;
      if(!wet&&i32(scene.vertical.w)>0){reflected+=1.67*reflectedStrips(wp,firstStrip,refl,width,dist,n0);}
    }
    if(scene.forwardTorch.w>.002){
      var cone: f32 = smoothstep(.841,.972,dot(-view,scene.forwardTorch.xyz));
      reflected+=scene.forwardTorch.w*vec3f(.89,.949,1.)*cone*pow(noV,23./width)/(1.+dist*dist*.265);
    }
    var scatter: vec3f = vec3f(.019,.031,.047)*(water+.24*handling)*batch.low.w;
    // SRC_ALPHA blend must not apply a second attenuation to the return.
    if(scene.failure.xy.x>=0.){scatter*=1.-.95*smoothstep(.0,.76,scene.failure.xy.x);}
    return vec4f((Fp*scene.screen.z*reflected+scatter)/opacity,opacity);
  }
  var dye: vec3f = toLinear(clamp(base,vec3f(0.),vec3f(1.18)));
  var facing: f32 = clamp(dot(n,view),.015,1.);
  var F0: vec3f = mix(vec3f(.038),dye,metal);
  var F: vec3f = fresnel(F0,facing);
  var R: vec3f = reflect(-view,n);
  var diffuse: vec3f = dye*(1.-metalLoss*metal);
  // A single smooth-interface Fresnel term removes too much body light
  // down a long aisle. Approximate the rough GGX grazing response for
  // the tile only. The filtered reflection retains its own Fresnel term.
  var loss: vec3f = F;
  if(floorTile){
    var cosine: f32 = sqrt(mix(facing*facing,1.,rough*rough*rough));
    loss=fresnel(F0,cosine);
  }
  var clearCover: bool = i32(batch.state.x)==1&&layer!=WINDOW;
  if(clearCover){diffuse=vec3f(0.);}
  var illumination: f32 = house(wp.z);
  var color: vec3f = diffuse*flux*scene.screen.w*illumination*(1.-loss);
  // Preserve the print's dye separation in midtones, with the remainder
  // supplied by the AgX display transform. Calibrated on the desk and
  // handset shadows before adding reflections and emitted light.
  if(pigment>0.&&i32(batch.state.x)==0&&metal<.25&&light<.001){
    var lo: f32 = min(color.r,min(color.g,color.b));
    var hi: f32 = max(color.r,max(color.g,color.b));
    var purity: f32 = (hi-lo)/(hi+lo+.0001);
    var energy: f32 = dot(color,vec3f(.2126,.7152,.0722));
    var mid: f32 = smoothstep(.04,.11,energy)*(1.-smoothstep(.30,.60,energy));
    var gain: f32 = .15*pigment*mid*smoothstep(.70,.85,purity)*(1.-smoothstep(.08,.25,metal));
    // Expand about neutral in a square-root encoding. Bound the gain so
    // even the weakest channel keeps at least a fifth of its amplitude.
    var body: vec3f = sqrt(max(color,vec3f(0.)));
    var y: f32 = dot(body,vec3f(.2126,.7152,.0722));
    var floorValue: f32 = min(body.r,min(body.g,body.b));
    body+=(body-y)*min(gain,.80*floorValue/max(.0001,y-floorValue));
    color=body*body;
  }
  if(!clearCover){color+=F0*(flux*(.132+0.71*metal)+vec3f(.014,.018,.024))*illumination;}
  if(i32(scene.failure.w)==0&&light<1.1&&rough<.94&&scene.screen.z>.0&&(wp.y>.018||n0.y<.9||i32(scene.stroke.w)==0)){
    var sampleScene: vec3f = offScreen(wp,R,rough);
    var occ: f32 = clamp(dot(flux,vec3f(.64,.77,.61)),0.,1.);
    var energy: f32 = mix(.13,1.,sqrt(occ))*(1.-.54*rough)*mix(.33,1.,sqrt(sunlight));
    if(i32(batch.state.x)==1){energy=clamp(select(.67,.39,layer==WINDOW)/(alpha+.08),.76,2.86);}
    var spec: vec3f = mix(F0,F,1.-rough*.84);
    color+=spec*min(sampleScene,vec3f(1.25+3.*(1.-rough)))*energy*(select(1.,.25,clearCover))*scene.screen.z*illumination*(1.-smoothstep(.745,.94,rough));
  }
  if(light>.001){
    var signal: i32 = (i32(faceTag.x)>>11u)&31;
    var modulate: f32 = power(signal);
    if(signal==1){modulate*=illumination;}
    if(scene.beacon.w>0.&&batch.low.xyz.x>0.&&batch.low.xyz.z<0.&&(signal==3||signal==4||signal==5)){
      modulate=max(modulate,.33*scene.beacon.w);
    }
    // Only the selector's fourteen diode bars. The level follows speech
    // energy, with the first pair lit while the channel is receiving.
    if(signal>=7&&signal<=9&&wp.x>1.13&&wp.x<1.204&&wp.z< -18.80&&wp.z> -19.02&&wp.y<.9){
      var meter: f32 = clamp(.14+(modulate-1.14)/1.49,0.,1.);
      var cell: f32 = (wp.x-1.13875)/.06286;
      modulate*=mix(.035,1.,smoothstep(cell-.02,cell+.02,meter)*step(.62,modulate));
    }
    // The talk lamp belongs to the operator's desk. Use floor distance so
    // the reflected camera reads the same state as the direct view.
    if(signal==12){modulate*=1.-smoothstep(2.65,3.05,length(sight.xz));}
    if(signal==4||signal==5||signal==17){
      var seed: f32 = hash(floor(wp*18.91)+vec3f(f32(signal)));
      modulate*=.1+.9*smoothstep(.265,.48,fract(seed*9.105+scene.eyeTime.w*(1.4+seed*1.87)));
    }
    // The primary camera sees the authored prism radiance. Compensate
    // only the filtered fixture image in the half-resolution floor pass.
    if(i32(scene.failure.w)==1){
      var overhead: f32 = step(2.25,wp.y)*smoothstep(.16,.66,-n0.y)*smoothstep(1.7,3.8,light);
      if(wp.y>5.7&&overhead>.5){
        // Five pole luminaires, one downward prism each. The corresponding
        // area lights sit outside the interior lighting grid. For their
        // planar reflection use the fixture power over pi times its aperture.
        // Leave the primary view, interior fixtures and diffuse bake alone.
        var watts: f32 = select(357.,559.,tint.r>tint.b);
        modulate*=watts/(3.14159265*.537*.326*8.13);
      }else{modulate*=1.+overhead*5.6;
      }
    }
    var strip: bool = gateLamp(signal)&&exitStrip(wp.y);
    if(strip||(gateLamp(signal)&&min(abs(wp.y-2.458),abs(wp.y-2.258))<.071&&abs(n0.y)<.01)){
      dye=gateColor(dye);
      modulate=max(modulate,max(power(22),scene.failure.z));
    }
    if(signal>=18&&signal<=20){
      // The vote cells are dark glass with a colored emitter behind it.
      // Ambient light passes twice through the filter, so a dead cell
      // cannot look lit even with the red alarm reflected in its face.
      var pigment: vec3f = tint.rgb/max(.01,max(tint.r,max(tint.g,tint.b)));
      var filterRGB: vec3f = pigment*pigment*pigment;
      color=color*.024+filterRGB*filterRGB*(.279*light*modulate);
    }else{color+=dye*light*modulate;
    }
    if(strip){color+=vec3f(1.,.028,.012)*light*scene.beacon.w;}
  }
  var apronContact: f32 = 1.;
  var apronSheen: f32 = 1.;
  if(i32(scene.failure.w)==0&&wp.y<.022&&n0.y>.91){
    if(wp.z>22.2){
      // The road and its 1 mm paint share a separate receiver 180 mm
      // below the lobby. Do not stamp it on wheel stops or drain covers.
      if(abs(wp.y+.18)<.002&&abs(wp.x)<23.5&&wp.z<43.5){
        var cell: vec2f = vec2f(1504.,3520.)+vec2f(64.,30.)*(wp.xz-vec2f(0.,22.2));
        var uv: vec2f = cell/fieldSize();
        apronContact=textureSampleGrad(uField,trilinear,uv,dpdx(uv),dpdy(uv)).a;
        color*=apronContact;
        if(i32(scene.stroke.w)>0){
          // A second, coarser footprint records wind-driven rain hitting
          // the pavement. Sheltered aggregate loses its smooth water film.
          var rain: vec2f = vec2f(3048.,3840.)+vec2f(7.,13.)*(wp.zx-vec2f(22.2,0.));
          rain/=fieldSize();
          var wet: f32 = textureSampleGrad(uField,trilinear,rain,dpdx(rain),dpdy(rain)).a;
          var shelter: f32 = clamp((1.-wet)*1.25,0.,1.);
          rough=mix(rough,max(.56,rough),shelter);
          // Smith masking for the equal incident and outgoing elevation
          // of a planar reflection. Preserve the open road calibration.
          var a: f32 = rough*rough;
          var g: f32 = 2.*facing/(facing+sqrt(a*a+(1.-a*a)*facing*facing));
          apronSheen=mix(1.,g*g,shelter);
        }
      }
    }else{
      var receiver: vec2f = (wp.xz+vec2f(21.5,24.5))*74./fieldSize();
      var contact: f32 = textureSampleGrad(uField,trilinear,receiver,dpdx(receiver),dpdy(receiver)).a;
      color*=contact;
    }
  }
  if(i32(scene.failure.w)==0&&wp.y<.022&&n0.y>.91&&i32(scene.stroke.w)>0){
    var hit: vec2f = vec2f(input.position.x,scene.screen.y-input.position.y)/scene.screen.xy;
    var shift: vec2f = (n.xz-n0.xz)*(.005+.014*rough);
    var film: vec2f = clamp(hit+shift,vec2f(.001),vec2f(.999));
    // Polished resilient flooring broadens the reflected strip fixtures along
    // the line of sight. Integrate their footprint in the reflected camera.
    // Project the vertical into this pixel, using the actual lens, yaw,
    // pitch and camera roll. A specular lobe shortens when viewed head-on.
    var axis: vec2f = scene.vertical.xyz.xy-(2.*hit-1.)*scene.vertical.xyz.z;
    var stretch: vec2f = axis*inverseSqrt(max(.048,dot(axis,axis)))*(1.-.54*facing*facing);
    var spread: f32 = clamp(rough*rough*.89,.006,.157);
    var d: vec2f = stretch*spread;
    var lod: f32 = clamp(log2(max(1.,(.12+.33*facing)*rough*rough*scene.screen.xy.y*.50)),.31,6.15);
    var mirror: vec3f = mirrorSample(film,lod)*.28;
    mirror+=.218*(mirrorSample(clamp(film+d*.44,vec2f(.001),vec2f(.999)),lod+.22)+mirrorSample(clamp(film-d*.44,vec2f(.001),vec2f(.999)),lod+.22));
    mirror+=.142*(mirrorSample(clamp(film+d,vec2f(.001),vec2f(.999)),lod+.49)+mirrorSample(clamp(film-d,vec2f(.001),vec2f(.999)),lod+.49));
    color+=F*mirror*(1.-rough*.98)*apronContact*apronSheen;
  }else if(i32(scene.failure.w)!=1){
    var cell: vec3i = vec3i(clamp(floor((wp+vec3f(23,1,26))*2.),vec3f(0),vec3f(95,15,99)));
    var specWeight: f32 = (1.-smoothstep(.644,.895,rough))*(select(select(.056+.944*sunlight,.25,i32(batch.state.x)==1),.44,layer==WINDOW));
    if(i32(scene.vertical.w)>0&&specWeight>.001&&light<1.1){
      var packedIDs: vec4u = textureLoad(uGroups,vec2i(cell.x,cell.y+16*cell.z),0);
      var left: i32 = i32((select(select(packedIDs.x,packedIDs.z,i32(scene.vertical.w)==2),packedIDs.y,i32(scene.vertical.w)==1))>>27u);
      if(left>0){
        var a2: f32 = max(.00009,sq(sq(rough)));
        var visFacing: f32 = sqrt(facing*facing*(1.-a2)+a2);
        for(var j=0;j<3;j++){
          if(left<=0){break;}
          var entry: vec4u = packedIDs&vec4u(511u);
          for(var k=0;k<4;k++){
            if(k>=left){break;}
            color+=specWeight*shadeLamp(i32(entry[k]),wp,view,n,R,a2,visFacing,F0,diffuse,facing);
          }
          left-=4;packedIDs>>=vec4u(9u);
        }
      }
    }
  }
  if(scene.forwardTorch.w>.002&&i32(scene.failure.w)==0){
    var e: f32 = dot(-view,scene.forwardTorch.xyz);
    var fall: f32 = (smoothstep(.841,.972,e)*.51+smoothstep(.973,.995,e)*.64)/(1.+dist*dist*.265);
    color+=scene.forwardTorch.w*vec3f(.89,.949,1.)*fall*(diffuse*facing*4.36+pow(facing,max(3.,23./rough))*F*1.2);
  }
  if(scene.guide.w>.05&&i32(scene.failure.w)==0){
    var d: vec3f = scene.guide.xyz-wp;
    var ls: f32 = dot(d,d);
    color+=scene.beacon.xyz*(diffuse+.085)*max(0.,dot(normalize(d),n))*.46*scene.guide.w/(.082+ls);
  }
  // Keep the air clear in the sealed halls. A little scattered light
  // remains high among the fixtures, out of the normal line of sight.
  var haze: f32 = 1.-exp(-dist*(.00042+max(0.,wp.y-2.1)*.00026));
  color=mix(color,vec3f(.048,.063,.089)*batch.low.w,haze);
  if(i32(batch.state.x)==1&&!clearCover){color+=vec3f(.021,.037,.062)*(.4+.6*(1.-facing))*batch.low.w;}
  if(scene.failure.xy.x>=0.){
    // Trip successive banks in world space, including the reflected pass.
    // A steady, single fade replaces the traveling loss for reduced motion.
    // Feather each adjacent bank over 1.5 m. A hard floor() here draws
    // six moving circles across the floor and its reflected fixtures.
    var span: f32 = length(wp.xz-scene.eyeTime.xyz.xz)/2.5+.3;
    var bank: f32 = min(6.,floor(span)+smoothstep(0.,.6,fract(span)));
    var at: f32 = .34+bank*.041;
    var down: f32 = select(smoothstep(at,at+.17,scene.failure.xy.x),smoothstep(.44,.84,scene.failure.xy.x),scene.failure.xy.y>.5);
    var night: vec3f = min(color,vec3f(.022))*vec3f(.038,.052,.071);
    if(scene.battery.w>0.){
      var d: vec3f = scene.battery.xyz-wp;
      var along: f32 = clamp(dot(d,scene.strip.xyz),-scene.strip.w,scene.strip.w);
      d-=along*scene.strip.xyz;
      var r2: f32 = dot(d,d);
      var facingLamp: f32 = max(dot(n,d*inverseSqrt(max(.00001,r2))),0.);
      var red: vec3f = vec3f(1.,.058,.013);
      // The prismatic lens emits. Nearby faces receive light from this
      // fixture only, attenuated along the length of the strip.
      var lens: f32 = (1.-smoothstep(scene.battery.w*.84,scene.battery.w+.032,sqrt(r2)))*step(.01,light);
      night+=red*(1.28*lens+.23*diffuse*facingLamp/(.38+r2));
    }
    color=mix(color,night,down);
  }
  return vec4f(max(vec3f(.0),color*(1.-.74*trim)),alpha);
}
