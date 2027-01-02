import assert from 'node:assert/strict'
import {test, type TestContext} from 'node:test'
import {focusCycle, focusFirst} from '../src/play/input.ts'

type Node = {
  name: string, localName: string, parentElement: Node | null, children: Node[], open: boolean, control: boolean
  hasAttribute(name: string): boolean
  querySelector(selector: string): Node | undefined
  getClientRects(): object[]
  focus(): void
}

// Mirrors Chromium: controls in a closed disclosure keep their layout
// boxes but ignore focus().
function panel(t: TestContext) {
  const doc = {activeElement: null as Node | null}
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {value: doc, configurable: true})
  t.after(() => previous ? Object.defineProperty(globalThis, 'document', previous) : Reflect.deleteProperty(globalThis, 'document'))
  const all: Node[] = []
  const add = (parent: Node | null, localName: string, name = localName): Node => {
    const node: Node = {
      name, localName, parentElement: parent, children: [], open: false,
      control: localName === 'button' || localName === 'summary',
      hasAttribute: attribute => attribute === 'open' && node.open,
      querySelector: () => node.children.find(child => child.localName === 'summary'),
      getClientRects: () => [{}],
      focus() {
        for (let n = node, up = n.parentElement; up; n = up, up = up.parentElement)
          if (up.localName === 'details' && !up.open && n.localName !== 'summary') return
        doc.activeElement = node
      }
    }
    parent?.children.push(node)
    all.push(node)
    return node
  }
  const root = add(null, 'section')
  add(root, 'button', 'read')
  const tools = add(root, 'details')
  add(tools, 'summary', 'send')
  const options = add(tools, 'div')
  add(options, 'button', 'ada')
  const reading = add(options, 'details')
  add(reading, 'summary', 'full-text')
  add(reading, 'button', 'transcript')
  add(root, 'button', 'close')
  const host = (from?: Node) => ({
    querySelectorAll: () => all.filter(n => {
      if (!n.control) return false
      for (let up = n.parentElement; up; up = up.parentElement) if (up === from) return true
      return !from
    })
  }) as unknown as HTMLElement
  const walk = (steps: number, back = false) => Array.from({length: steps}, () => {
    focusCycle(host(), back)
    return doc.activeElement?.name
  })
  return {doc, tools, reading, options, host, walk}
}

test('Tab and the D-pad pass a closed station menu in both directions', t => {
  const {walk} = panel(t)
  assert.deepEqual(walk(4), ['read', 'send', 'close', 'read'])
  assert.deepEqual(walk(2, true), ['close', 'send'])
})

test('nested disclosures join the focus order only while every ancestor is open', t => {
  const {walk, tools, reading} = panel(t)
  tools.open = true
  assert.deepEqual(walk(5), ['read', 'send', 'ada', 'full-text', 'close'])
  reading.open = true
  assert.deepEqual(walk(1, true), ['transcript'])
  walk(1)
  tools.open = false
  assert.deepEqual(walk(1, true), ['send'])
})

test('initial focus skips controls folded inside a closed disclosure', t => {
  const {doc, host, options, tools} = panel(t)
  focusFirst(host(options))
  assert.equal(doc.activeElement, null)
  tools.open = true
  focusFirst(host(options))
  assert.equal(doc.activeElement!.name, 'ada')
})
