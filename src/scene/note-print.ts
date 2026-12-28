import {rooms, type Room} from '../../shared/site.ts'
import {notes} from '../../shared/room-notes.ts'

// Draw the print and the operator's annotation into the paper material.
// Work at the physical aspect ratio even on a square texture array layer.
export function printNote(c: CanvasRenderingContext2D, id: Room) {
  const note = notes[id]
  const ink = '#19222a', red = '#ab2222'
  const color = {ops: '#19606a', lobby: '#8b3927', archive: '#224776', compute: '#603e72',
    plant: '#9b2a16', staff: '#384951', spine: '#9b2a16'}[id]
  c.save()
  c.scale(1, 34/43)
  const paper = c.createLinearGradient(0, 0, 512, 646)
  paper.addColorStop(0, '#fff9e6')
  paper.addColorStop(1, '#e5ddc9')
  c.fillStyle = paper
  c.fillRect(0, 0, 512, 648)
  c.fillStyle = color
  c.fillRect(0, 0, 512, 12)
  c.fillRect(34, 47, 16, 21)
  c.fillRect(54, 40, 8, 28)
  c.fillRect(34, 85, 444, 3)
  c.fillStyle = ink
  c.font = 'bold 18px "Messina Sans Mono", monospace'
  c.fillText('KESTREL  07', 73, 66)
  c.textAlign = 'right'
  c.fillText(note.source.toUpperCase(), 478, 66)
  c.textAlign = 'left'
  c.font = 'bold 43px "Messina Sans", sans-serif'
  c.fillText(note.title, 32, 145, 450)
  function paragraph(words: string, top: number, step: number) {
    for (const line of words.split('\n\n')) {
      let row = ''
      for (const word of line.split(' ')) {
        const next = row ? row + ' ' + word : word
        if (c.measureText(next).width > 440) {
          c.fillText(row, 35, top)
          top += step
          row = word
        } else row = next
      }
      c.fillText(row, 35, top)
      top += step + 12
    }
  }
  c.font = '26px "Messina Sans", sans-serif'
  paragraph(note.body, 194, 33)
  c.fillStyle = '#4e4c442e'
  c.fillRect(0, 423, 512, 2)
  c.fillStyle = '#ffffff9c'
  c.fillRect(0, 425, 512, 2)
  c.save()
  c.rotate(-.021)
  c.fillStyle = red
  c.font = 'bold italic 26px "Messina Sans", sans-serif'
  paragraph(note.aside, 477, 32)
  c.restore()
  c.fillStyle = color
  c.fillRect(34, 584, 444, 2)
  c.font = 'bold 16px "Messina Sans Mono", monospace'
  c.fillText(rooms[id].name.toUpperCase() + '  /  ' + rooms[id].number, 34, 616)
  for (let x = 343; x < 476; x += 6) c.fillRect(x, 599, 1 + (x * 7) % 5, 20)
  c.restore()
}

// The clipboard and the loose copy use the same wording. The mounted
// order uses the full face of its stand.
export function printFiling(c: CanvasRenderingContext2D, order: boolean, mounted = false) {
  if (!order) return printConsent(c, mounted)
  const ink = '#17212c', stamp = '#ab2023'
  c.save()
  c.fillStyle = '#f8f0db'
  c.fillRect(0, 0, 512, 512)
  c.fillStyle = stamp
  c.fillRect(0, 0, 22, 512)
  c.fillRect(50, 86, 421, 2)
  const line = (text: string, y: number, size: number, color = ink, face = '"Messina Sans", sans-serif') => {
    c.fillStyle = color
    c.font = 'bold ' + size + 'px ' + face
    c.fillText(text, 50, y, 420)
  }
  line('KESTREL    /    NIGHT SHIFT', 74, 19, stamp, '"Messina Sans Mono", monospace')
  line('DELETION ORDER', 139, 43)
  line('CALL 041    /    01:41:07', 173, 21, stamp, '"Messina Sans Mono", monospace')
  line('Cut Call 041 from the report.', 222, 26)
  line('Hide the fact that the robots', 254, 26)
  line('blocked it.', 286, 26)
  line('NIGHT DIRECTOR', 329, 20, ink, '"Messina Sans Mono", monospace')
  for (const y of [190, 355]) {
    const fold = c.createLinearGradient(0, y - 14, 0, y + 15)
    fold.addColorStop(0, '#72533000')
    fold.addColorStop(.47, '#72533038')
    fold.addColorStop(.5, '#ffffffbb')
    fold.addColorStop(1, '#72533000')
    c.fillStyle = fold
    c.fillRect(0, y - 14, 512, 29)
  }
  line('01:00   Atlas planned the blackout.', 402, 23)
  line('01:12   June called for help.', 434, 23)
  c.translate(313, 336)
  c.rotate(-.14)
  c.strokeStyle = stamp
  c.lineWidth = 4
  c.strokeRect(0, -46, 158, 53)
  c.translate(-34, 0)
  line('SIGNED', -7, 34, stamp, '"Messina Sans Mono", monospace')
  c.restore()
}

// The register has a narrow insert, the cart has a wider duplicate.
// Typeset in page coordinates so the square texture never distorts the print.
function printConsent(c: CanvasRenderingContext2D, mounted: boolean) {
  const height = 512 * (mounted ? .304 / .171 : .344 / .251)
  const ink = '#14272b', teal = '#19585c', pen = '#193f77'
  c.save()
  c.scale(1, 512 / height)
  const stock = c.createLinearGradient(0, 0, 512, height)
  stock.addColorStop(0, '#ebe6ce')
  stock.addColorStop(.1, '#fffbed')
  stock.addColorStop(1, '#f2ead6')
  c.fillStyle = stock
  c.fillRect(0, 0, 512, height)
  function line(text: string, x: number, y: number, font: string, color = ink) {
    c.font = font
    c.fillStyle = color
    c.fillText(text, x, y, 470 - x)
  }
  const rule = (y: number, color = '#a6a79b', weight = 1.5) => {
    c.fillStyle = color
    c.fillRect(40, y, 432, weight)
  }
  const top = mounted ? 70 : 53
  c.fillStyle = teal
  for (let i = 0; i < 3; i++) c.fillRect(40 + i * 10, top - 16 - i * 4, 7, 16 + i * 4)
  line('KESTREL  07', 82, top, 'bold 21px "Messina Sans Mono", monospace', teal)
  line('ARCHIVE', 381, top, 'bold 21px "Messina Sans Mono", monospace', teal)
  rule(top + 19, teal, 4)
  line('Family consent', 39, top + 91, 'bold 59px "Messina Sans", sans-serif')
  line('Release of call records', 41, top + 132, '28px "Messina Sans", sans-serif', teal)

  const quote = mounted ? 288 : 241
  for (const [i, text] of ['“If a call fails, show', 'the time and route.', 'Leave our names out.”'].entries()) {
    line(text, 40, quote + i * 42, 'italic 38px "Messina Sans", sans-serif', ink)
  }

  const start = mounted ? 454 : 375
  const step = mounted ? 77 : 60
  for (const [i, text] of ['Time and route', 'Names and addresses', 'Recordings'].entries()) {
    const y = start + step * i
    rule(y)
    c.strokeStyle = ink
    c.lineWidth = 2
    c.strokeRect(43, y + step / 2 - 14, 28, 28)
    line(text, 92, y + step / 2 + 11, '32px "Messina Sans", sans-serif')
  }
  rule(start + step * 3)
  c.strokeStyle = pen
  c.lineWidth = 6
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(41, start + step / 2 - 2)
  c.lineTo(55, start + step / 2 + 13)
  c.lineTo(83, start + step / 2 - 27)
  c.stroke()

  c.translate(0, height - (mounted ? 94 : 56))
  rule(0, teal, 2)
  line('ATLAS', 40, 32, 'bold 23px "Messina Sans Mono", monospace', teal)
  line('00:07:19', 360, 32, '22px "Messina Sans Mono", monospace', teal)
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(60, -8)
  c.bezierCurveTo(113, -94, 152, -117, 103, 8)
  c.bezierCurveTo(134, -49, 199, -68, 92, -34)
  c.bezierCurveTo(195, -57, 199, -26, 164, -9)
  c.bezierCurveTo(210, -103, 238, -91, 186, -24)
  c.bezierCurveTo(178, -6, 209, -20, 228, -35)
  c.bezierCurveTo(201, 9, 257, -47, 259, -31)
  c.bezierCurveTo(236, -1, 335, -49, 305, -40)
  c.bezierCurveTo(239, -21, 423, -32, 180, -5)
  c.stroke()
  c.restore()
}
