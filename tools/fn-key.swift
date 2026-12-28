import CoreGraphics
import Foundation

// Report only the Globe modifier to the local game, and only when it changes.
var previous: Bool?
let output = FileHandle.standardOutput
while true {
  let pressed = CGEventSource.flagsState(.combinedSessionState).contains(.maskSecondaryFn)
  if pressed != previous {
    try output.write(contentsOf: Data([pressed ? 49 : 48]))
    previous = pressed
  }
  Thread.sleep(forTimeInterval: 0.025)
}
