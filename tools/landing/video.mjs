/** Both web edits use the same colour conversion and decoder limits.
 * Only cut from full-size cameras. A larger output size alone is no proof
 * of a native source. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

export const work = process.env.LANDING_WORK || '.local/landing-review'
export const art = process.env.LANDING_ART || 'src/landing/art'
export const camera = (id) => join(work, 'frames', id)
export const fps = 24
export const encode = [
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-tune', 'film',
  '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level:v', '5.1',
  '-threads', '6', '-g', String(fps), '-x264-params', 'open-gop=0:ref=3',
  '-maxrate', '72M', '-bufsize', '108M', '-video_track_timescale', '24000',
  '-color_range', 'tv', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-colorspace', 'bt709', '-movflags', '+faststart'
]
export const rgbToVideo =
  'scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p'

export function checkVideo(path, width, height, frames) {
  const rows = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-of', 'json',
    '-show_entries', 'stream=codec_name,width,height,nb_frames,avg_frame_rate,pix_fmt,color_space', path
  ])).streams
  assert.equal(rows.length, 1)
  const v = rows[0]
  assert.deepEqual(
    [v.codec_name, v.width, v.height, Number(v.nb_frames), v.avg_frame_rate, v.pix_fmt, v.color_space],
    ['h264', width, height, frames, fps + '/1', 'yuv420p', 'bt709'],
    path + ' has the wrong camera size, timing or format'
  )
}
