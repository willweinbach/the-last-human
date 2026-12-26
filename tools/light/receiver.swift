import Foundation
import Metal
// Read the original solve and compute only the affected fittings. Arguments are
// the baker directory, the immutable scene data and the private scratch path.
let argv=CommandLine.arguments
let contacts=argv.count==5 && argv[4]=="contacts"
precondition(argv.count==4 || contacts)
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
let v=try load(base+"vertices.bin"),t=try load(contacts ? base+"static.bin" : tmp+"open.bin")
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
let params=try Data(contentsOf:URL(fileURLWithPath:tmp+"input.bin"))
precondition(params.count==52 && Int(params.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:20,as:UInt32.self)})==count)
// This buffer is a private copy. Advance only complete actuator batches
// and reuse the same acceleration storage after each command finishes.
var sourceY:[(Int,Float)]=[]
let positions=v.contents().assumingMemoryBound(to:Float.self)
if contacts {
 let ranges=try Data(contentsOf:URL(fileURLWithPath:tmp+"addresses.bin"))
 precondition(!ranges.isEmpty && ranges.count%8==0)
 ranges.withUnsafeBytes{p in
  for k in stride(from:0,to:p.count,by:8){
   let begin=Int(p.loadUnaligned(fromByteOffset:k,as:UInt32.self))
   let n=Int(p.loadUnaligned(fromByteOffset:k+4,as:UInt32.self))
   precondition(begin+n<=v.length/32)
   for j in begin..<(begin+n){sourceY.append((j*8+1,positions[j*8+1]))}
  }
 }
}
for frame in 0..<(contacts ? 5 : 1){
 for (index,y) in sourceY {positions[index]=y-0.055*Float(frame)}
 let cmd=queue.makeCommandBuffer()!
 let builder=cmd.makeAccelerationStructureCommandEncoder()!
 builder.build(accelerationStructure:world,descriptor:geometry,scratchBuffer:scratch,scratchBufferOffset:0)
 builder.endEncoding()
 let pass=cmd.makeComputeCommandEncoder()!
 pass.setComputePipelineState(pipeline)
 pass.setBuffer(targets,offset:0,index:0)
 params.withUnsafeBytes{p in pass.setBytes(p.baseAddress!,length:p.count,index:1)}
 for (i,b) in ([v,t]+arrays+[output]).enumerated(){pass.setBuffer(b,offset:0,index:i+2)}
 pass.setAccelerationStructure(world,bufferIndex:10)
 let threads=min(128,pipeline.maxTotalThreadsPerThreadgroup)
 pass.dispatchThreadgroups(MTLSize(width:(count+threads-1)/threads,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:threads,height:1,depth:1))
 pass.endEncoding()
 cmd.commit();cmd.waitUntilCompleted()
 if let error=cmd.error{throw error}
 let data=Data(bytes:output.contents(),count:output.length)
 let name=contacts ? "pose-\(frame).raw" : "samples.raw"
 try data.write(to:URL(fileURLWithPath:tmp+name),options:.atomic)
}
print("Re-exposed \(count) samples per pose with \(desc.triangleCount) triangles")
