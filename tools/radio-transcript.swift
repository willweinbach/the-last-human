// Optional Apple Silicon helper. Read one finished, mono PCM16 hold from
// stdin. No microphone, audio files, asset downloads or remote recognizer.
import AVFAudio
import Foundation
import Speech

@available(macOS 26, *)
func transcribe(_ data: Data) async throws -> String? {
    guard SpeechTranscriber.isAvailable,
          let locale = await SpeechTranscriber.installedLocales.first(where: {
              $0.language.languageCode?.identifier == "en" && $0.region?.identifier == "US"
          }) else { return nil }

    let reader = SpeechTranscriber(locale: locale, transcriptionOptions: [],
        reportingOptions: [], attributeOptions: [.transcriptionConfidence])
    let analyzer = SpeechAnalyzer(modules: [reader])
    let frames = AVAudioFrameCount(data.count / 2)
    guard let source = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 24000,
                                     channels: 1, interleaved: false),
          let input = AVAudioPCMBuffer(pcmFormat: source, frameCapacity: frames),
          let samples = input.int16ChannelData?[0],
          let target = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [reader]),
          let converter = AVAudioConverter(from: source, to: target) else { return nil }
    input.frameLength = frames
    _ = data.copyBytes(to: UnsafeMutableRawBufferPointer(start: samples, count: data.count))
    let capacity = AVAudioFrameCount(ceil(Double(frames) * target.sampleRate / source.sampleRate)) + 512
    guard let output = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: capacity) else { return nil }
    var supplied = false
    var error: NSError?
    let status = converter.convert(to: output, error: &error) { _, state in
        if supplied { state.pointee = .endOfStream; return nil }
        supplied = true
        state.pointee = .haveData
        return input
    }
    guard status != .error, error == nil, output.frameLength > 0 else { return nil }
    let stream = AsyncStream<AnalyzerInput> { sequence in
        sequence.yield(AnalyzerInput(buffer: output))
        sequence.finish()
    }
    let text = Task { () throws -> String? in
        var line = ""
        var scores = [Double]()
        for try await result in reader.results {
            guard result.isFinal else { return nil }
            let words = result.text
            for run in words.runs {
                let phrase = words[run.range].characters
                guard phrase.contains(where: { $0.isLetter || $0.isNumber }) else { continue }
                guard let score = run.transcriptionConfidence, score >= 0.55 else { return nil }
                scores.append(score)
            }
            line += String(words.characters)
        }
        // Never send a clipped phrase or silently skip an uncertain word.
        guard !scores.isEmpty, scores.reduce(0, +) / Double(scores.count) >= 0.80 else { return nil }
        return line.trimmingCharacters(in: .whitespacesAndNewlines)
    }
    _ = try await analyzer.analyzeSequence(stream)
    try await analyzer.finalizeAndFinishThroughEndOfInput()
    return try await text.value
}

if #available(macOS 26, *) {
    let pcm = FileHandle.standardInput.readDataToEndOfFile()
    guard pcm.count >= 4800, pcm.count <= 25 * 48000, pcm.count.isMultiple(of: 2) else { exit(0) }
    if let line = try? await transcribe(pcm), !line.isEmpty { print(line) }
}
