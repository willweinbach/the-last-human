import Foundation
import Metal
// Read the original solve and compute only the open sockets. Arguments are
// the baker directory, the immutable scene data and the private scratch path.
let argv=CommandLine.arguments
precondition(argv.count==4)
let src=argv[1], base=argv[2], tmp=argv[3]
let device=MTLCreateSystemDefaultDevice()!
let source=try String(contentsOfFile:src+"archive.metal",encoding:.utf8)+"\n"+String(contentsOfFile:src+"receiver.metal",encoding:.utf8)
let lib=try device.makeLibrary(source:source,options:nil)
let pipeline=try device.makeComputePipelineState(function:lib.makeFunction(name:"receiver")!)
let queue=device.makeCommandQueue()!
func load(_ path:String)throws->MTLBuffer{
 let data=try Data(contentsOf:URL(fileURLWithPath:path),options:.mappedIfSafe)
 return data.withUnsafeBytes{buffer in
  device.makeBuffer(bytes:buffer.baseAddress!,length:buffer.count,options:.storageModeShared)!
 }
}
let targets=try load(tmp+"targets.bin")
let v=try load(base+"vertices.bin"),t=try load(tmp+"open.bin")
let arrays=try ["lamps.bin","groups.bin","reflectance.bin","flux.raw","corners.raw"].map{try load(base+$0)}
precondition(targets.length%32==0 && t.length%12==0)
let count=targets.length/32
let output=device.makeBuffer(length:count*4,options:.storageModeShared)!
let desc=MTLAccelerationStructureTriangleGeometryDescriptor()
desc.vertexBuffer=v;desc.vertexStride=32;desc.vertexFormat = .float3
desc.indexBuffer=t;desc.indexType = .uint32;desc.triangleCount=t.length/12;desc.opaque=true
let geometry=MTLPrimitiveAccelerationStructureDescriptor()
geometry.geometryDescriptors=[desc]
let size=device.accelerationStructureSizes(descriptor:geometry)
let world=device.makeAccelerationStructure(size:size.accelerationStructureSize)!
let scratch=device.makeBuffer(length:size.buildScratchBufferSize,options:.storageModePrivate)!
let cmd=queue.makeCommandBuffer()!
let builder=cmd.makeAccelerationStructureCommandEncoder()!
builder.build(accelerationStructure:world,descriptor:geometry,scratchBuffer:scratch,scratchBufferOffset:0)
builder.endEncoding()
let pass=cmd.makeComputeCommandEncoder()!
pass.setComputePipelineState(pipeline)
pass.setBuffer(targets,offset:0,index:0)
let params=try Data(contentsOf:URL(fileURLWithPath:tmp+"input.bin"))
precondition(params.count==52 && Int(params.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:20,as:UInt32.self)})==count)
params.withUnsafeBytes{p in pass.setBytes(p.baseAddress!,length:p.count,index:1)}
for (i,b) in ([v,t]+arrays+[output]).enumerated(){pass.setBuffer(b,offset:0,index:i+2)}
pass.setAccelerationStructure(world,bufferIndex:10)
let threads=min(128,pipeline.maxTotalThreadsPerThreadgroup)
pass.dispatchThreadgroups(MTLSize(width:(count+threads-1)/threads,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:threads,height:1,depth:1))
pass.endEncoding()
cmd.commit();cmd.waitUntilCompleted()
if let error=cmd.error{throw error}
let data=Data(bytesNoCopy:output.contents(),count:output.length,deallocator:.none)
try data.write(to:URL(fileURLWithPath:tmp+"samples.raw"),options:.atomic)
print("Re-exposed \(data.count/4) receiver samples with \(desc.triangleCount) static triangles")
