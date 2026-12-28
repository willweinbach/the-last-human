import Foundation
import Metal
// macOS authoring helper. The distributable game serves the results as ordinary WebGL assets.
let start=Date()
func report(_ note:String){
 print(String(format:"%6.2fs",Date().timeIntervalSince(start)),note);fflush(stdout)
}
let device=MTLCreateSystemDefaultDevice()!
guard device.supportsRaytracing else {fatalError("A ray tracing-enabled authoring device is required.")}
let queue=device.makeCommandQueue()!
let base=".local/site/"
let settings=ProcessInfo.processInfo.environment
let lib:MTLLibrary
do{
 lib=try device.makeLibrary(source:try String(contentsOfFile:"tools/light/archive.metal",encoding:.utf8),options:nil)
}catch{
 FileHandle.standardError.write(Data("\(error)\n".utf8));exit(1)
}
if settings["CHECK"] != nil {report("shaders ready");exit(0)}
func load(_ name:String)->MTLBuffer{
 let blob=try! Data(contentsOf:URL(fileURLWithPath:base+name+".bin"),options:.mappedIfSafe)
 let buf=device.makeBuffer(length:blob.count,options:.storageModeShared)!
 blob.copyBytes(to:buf.contents().assumingMemoryBound(to:UInt8.self),count:blob.count)
 buf.label=name
 return buf
}
func allocate(_ n:Int,_ title:String,_ gpu:Bool=true)->MTLBuffer{
 let b=device.makeBuffer(length:n,options:gpu ? .storageModePrivate : .storageModeShared)!
 b.label=title
 return b
}
struct Summary:Decodable{
 var lightWidth:Int
 var lightHeight:Int
 var nVerts:Int
 var stride:Int
 var manifest:String
}
let meta=try! JSONDecoder().decode(Summary.self,from:Data(contentsOf:URL(fileURLWithPath:base+"site.json")))
let verts=load("vertices"),tri=load("static"),cards=load("charts"),lamps=load("lamps"),groups=load("groups"),avg=load("reflectance")
let count=meta.lightWidth*meta.lightHeight
let desc=MTLAccelerationStructureTriangleGeometryDescriptor()
desc.vertexBuffer=verts;desc.vertexStride=meta.stride;desc.vertexFormat = .float3
desc.indexBuffer=tri;desc.indexType = .uint32;desc.triangleCount=tri.length/12;desc.opaque=true
let geometry=MTLPrimitiveAccelerationStructureDescriptor()
geometry.geometryDescriptors=[desc]
let size=device.accelerationStructureSizes(descriptor:geometry)
let scene=device.makeAccelerationStructure(size:size.accelerationStructureSize)!
func build(){
 let cmd=queue.makeCommandBuffer()!
 let scratch=allocate(size.buildScratchBufferSize,"scratch")
 let encoder=cmd.makeAccelerationStructureCommandEncoder()!
 encoder.build(accelerationStructure:scene,descriptor:geometry,scratchBuffer:scratch,scratchBufferOffset:0)
 encoder.endEncoding()
 cmd.commit();cmd.waitUntilCompleted()
 if let error=cmd.error {fatalError("\(error)")}
}
build()
report("\(device.name), scene \(meta.manifest), \(desc.triangleCount) triangles")
struct Input{
 var width=UInt32(meta.lightWidth), height=UInt32(meta.lightHeight), charts=UInt32(cards.length/80), nverts=UInt32(meta.nVerts)
 var offset:UInt32=0, span:UInt32=0
 // Keep the fallbacks separate. Apple Swift 6.4.4 reused the first
 // nil-coalescing fallback across grouped property initializers. Pin the
 // measured full-scene profile so another toolchain reproduces the plates.
 var rays=UInt32(settings["SHADOW"] ?? "6")!
 var indirect=UInt32(settings["BOUNCE"] ?? "16")!
 var gain=Float(settings["GAIN"] ?? "0.28")!
 var white=Float(settings["WHITE"] ?? "0.28")!
 var ao=Float(settings["OCCLUSION"] ?? "0.28")!
 var unused:Float=0
 var order:UInt32=0
}
var params=Input()
precondition(MemoryLayout<Input>.stride==52)
report("Transport gain \(params.gain), white \(params.white), occlusion \(params.ao)")
params.unused=Float(settings["GLOSS"] ?? "4")!
let labels=allocate(count*4,"charts")
let direct=allocate(count*8,"direct irradiance")
let indirect=allocate(count*8,"diffuse irradiance")
let orders=Int(settings["ORDERS"] ?? "2")!
precondition((1...6).contains(orders),"One to six indirect passes are supported")
let collected=allocate(orders>1 ? count*8 : 8,"gathered light")
let smallParts=allocate(meta.nVerts*8,"unwrapped hardware")
let raw=allocate(count*4,"lightmap",false)
let sources=load("samples"),sites=load("probes"),glossy=load("specular")
let positions=sites.contents().assumingMemoryBound(to:Float.self)
let mirrorSize=Int(positions[0])*Int(positions[1])
let probePixels=allocate(mirrorSize*4,"glossy field",false)
var glossyWorld:MTLAccelerationStructure?
let perCorner=allocate(meta.nVerts*4,"vertex lighting",false)
func run(_ name:String,items:Int,output:MTLBuffer,step:Int=131072) {
 let pipeline:MTLComputePipelineState
 do{pipeline=try device.makeComputePipelineState(function:lib.makeFunction(name:name)!)}
 catch{fatalError("\(error)")}
 let thread=128
 let batches=(items+step-1)/step
 var last:MTLCommandBuffer?
 for i in 0..<batches {autoreleasepool{
  let cmd=queue.makeCommandBuffer()!;cmd.label=name
  if name=="raster"{
   let clear=cmd.makeBlitCommandEncoder()!
   clear.fill(buffer:labels,range:0..<labels.length,value:0);clear.endEncoding()
  }
  let pass=cmd.makeComputeCommandEncoder()!
  pass.setComputePipelineState(pipeline)
  params.offset=UInt32(i*step);params.span=UInt32(min(step,items-i*step))
  pass.setBytes(&params,length:MemoryLayout<Input>.stride,index:2)
  pass.setBuffer(cards,offset:0,index:0);pass.setBuffer(labels,offset:0,index:1)
  if name == "heel" {
   pass.setBuffer(sites,offset:0,index:0)
   pass.setBuffer(output,offset:0,index:10)
   pass.setAccelerationStructure(glossyWorld!,bufferIndex:11)
  }else if name == "exposure"{
   for (slot,buf) in [sites,sources,sites,verts,glossy,raw,perCorner].enumerated() where slot != 2{pass.setBuffer(buf,offset:0,index:slot)}
   pass.setBuffer(output,offset:0,index:10)
   pass.setAccelerationStructure(glossyWorld!,bufferIndex:11)
  }else if name != "raster"{
   for (slot,buf) in [verts,tri,lamps,groups,avg,direct,indirect,output].enumerated(){pass.setBuffer(buf,offset:0,index:slot+3)}
   pass.setAccelerationStructure(scene,bufferIndex:11)
   pass.setBuffer(smallParts,offset:0,index:12);pass.setBuffer(collected,offset:0,index:13)
  }
  let n=name=="raster" ? items : (Int(params.span)+thread-1)/thread
  pass.dispatchThreadgroups(MTLSize(width:n,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:thread,height:1,depth:1))
  pass.endEncoding()
  cmd.commit()
  if let previous=last {
   previous.waitUntilCompleted()
   if let e=previous.error {fatalError("\(e)")}
  }
  last=cmd
  if i>0 && i%48==0 {report("\(name) \(i)/\(batches)")}
 }}
 last?.waitUntilCompleted()
 if let error=last?.error {fatalError("\(error)")}
 report("\(name) finished")
}
func save(_ buffer:MTLBuffer,_ name:String){
 let blob=Data(bytesNoCopy:buffer.contents(),count:buffer.length,deallocator:.none)
 try! blob.write(to:URL(fileURLWithPath:base+name),options:.atomic)
}
do {
 let cells=lamps.length/64*160*160
 let shadow=allocate(cells*2,"fixture visibility",false)
 run("fixtureDepth",items:cells,output:shadow)
 save(shadow,"fixtures.raw")
}
if settings["FIXTURES_ONLY"] == "1" { exit(0) }
run("raster",items:Int(params.charts),output:raw,step:Int(params.charts))
run("primary",items:count,output:raw)
run("incident",items:meta.nVerts,output:raw)
let rays=params.indirect
for n in 0..<orders{
 params.order=UInt32(n)
 // The intermediate return gets integrated once more by the next hemisphere.
 params.indirect=n == orders-1 ? rays : min(rays,max(12,rays/2))
 run("bounce",items:count,output:raw)
 if n<orders-1 { run("accumulate",items:count,output:raw,step:524288) }
}
run("compose",items:count,output:raw,step:524288)
save(raw,"flux.raw")
run("perVertex",items:meta.nVerts,output:perCorner)
save(perCorner,"corners.raw")
// The glossy pass also sees printed film and the view through the windows.
desc.indexBuffer=glossy;desc.triangleCount=glossy.length/12
let specSize=device.accelerationStructureSizes(descriptor:geometry)
glossyWorld=device.makeAccelerationStructure(size:specSize.accelerationStructureSize)!
do{
 let cmd=queue.makeCommandBuffer()!
 let scratch=allocate(specSize.buildScratchBufferSize,"reflection scratch")
 let encoder=cmd.makeAccelerationStructureCommandEncoder()!
 encoder.build(accelerationStructure:glossyWorld!,descriptor:geometry,scratchBuffer:scratch,scratchBufferOffset:0)
 encoder.endEncoding();cmd.commit();cmd.waitUntilCompleted()
 if let error=cmd.error {fatalError("\(error)")}
}
run("exposure",items:mirrorSize,output:probePixels,step:524288)
// Reuse the glossy allocation once the RGB probe field is complete.
// Only static near-floor triangles contribute. The fourth channel stores
// a continuous world projection, independent of the probe grid.
glossyWorld=nil
do{
 let feet=load("feet")
 desc.indexBuffer=feet;desc.triangleCount=feet.length/12
 let bounds=device.accelerationStructureSizes(descriptor:geometry)
 glossyWorld=device.makeAccelerationStructure(size:bounds.accelerationStructureSize)!
 let cmd=queue.makeCommandBuffer()!
 let scratch=allocate(bounds.buildScratchBufferSize,"ground scratch")
 let encoder=cmd.makeAccelerationStructureCommandEncoder()!
 encoder.build(accelerationStructure:glossyWorld!,descriptor:geometry,scratchBuffer:scratch,scratchBufferOffset:0)
 encoder.endEncoding();cmd.commit();cmd.waitUntilCompleted()
 if let error=cmd.error {fatalError("\(error)")}
}
run("heel",items:mirrorSize,output:probePixels,step:262144)
save(probePixels,"specular.raw")
try! meta.manifest.write(toFile:base+"ready",atomically:true,encoding:.utf8)
report("Wrote surfaces and corner samples")
