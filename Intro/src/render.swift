import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!
let q=d.makeCommandQueue()!
let lib: MTLLibrary
do { lib=try d.makeLibrary(source:try String(contentsOfFile:"src/world.metal", encoding:.utf8), options:nil) }catch{FileHandle.standardError.write(Data("\(error)\n".utf8)); exit(1)}
func shader(_ name:String)->MTLComputePipelineState {try! d.makeComputePipelineState(function:lib.makeFunction(name:name)!)}
let world=shader("world"), finish=shader("finish"),blur=shader("blur")
let args=CommandLine.arguments
let w=Int(args[1])!,h=w*9/16, fps=Float(args[2])!
let n=w*h
let rgba=d.makeBuffer(length:4*n,options:.storageModeShared)!
let img=d.makeBuffer(length:n*8,options:.storageModePrivate)!
let p=d.makeBuffer(length:n*4,options:.storageModeShared)!
let bloom=d.makeBuffer(length:n*8,options:.storageModePrivate)!
let layer=d.makeBuffer(length:n*4,options:.storageModeShared)!
var last = -1
let amp=(try! String(contentsOfFile:"production/envelope", encoding:.utf8)).split(separator:" ").map{Float($0)!}
let changes=(try! String(contentsOfFile:"production/edits", encoding:.utf8)).split(separator:"\n").map{Float($0)!}
for f in Int(args[3])!..<Int(args[4])! {autoreleasepool {
 let t=Float(f)/fps
 let idx=changes.lastIndex(where:{$0 <= t})!
 if idx != last {
  let data=try! Data(contentsOf:URL(fileURLWithPath:"production/card\(idx).rgba"))
  precondition(data.count==4*n)
  data.copyBytes(to:layer.contents().assumingMemoryBound(to:UInt8.self),count:n*4);last=idx
 }
 var param:[Float]=[Float(w),Float(h),t,t-changes[idx],changes[idx+1]-t,Float(idx),amp[f]]
 let cmd=q.makeCommandBuffer()!
 let read=fread(p.contents(),1,n*4,stdin);if read != n*4 {fatalError("Incomplete negative") }

 func launch(_ s:MTLComputePipelineState,_ count:Int){
  let enc=cmd.makeComputeCommandEncoder()!
  enc.setComputePipelineState(s)
  enc.setBytes(&param,length:28,index:0)
  for (i,b) in [img,p,bloom,layer,rgba].enumerated(){ enc.setBuffer(b,offset:0,index:i+1) }
  enc.dispatchThreads(MTLSize(width:count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:256,height:1,depth:1));enc.endEncoding()
 }

 launch(world,n);launch(blur,n/16);launch(finish,n)
 cmd.commit();cmd.waitUntilCompleted()
 if let err=cmd.error {fatalError("\(err)")}
 FileHandle.standardOutput.write(Data(bytesNoCopy:rgba.contents(),count:n*4,deallocator:.none))
}}
