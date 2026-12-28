/** Real browser checks for both the dev shell and the shipped Vite output.
 * Boot an offline server on a private port. Never start a paid radio turn. */
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { createGame } from '../../server/game.ts'
import { mkdir } from 'node:fs/promises'

const dev = !process.argv.includes('--built')
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const mode = dev ? 'source' : 'built'
const folder = '.local/landing-review/' + engine.name() + '-' + mode
await mkdir(folder, { recursive: true })
const server = await createGame({ dev, port: 0, landing: true })
let browser
try {
  const get = (path) => fetch(server.url + path)
  for (const entry of ['/?preview=1', '/landing.html']) {
    const document = await (await get(entry)).text()
    assert.match(document, /id="characters"/)
    assert.doesNotMatch(document, /@vite\/client/)
  }
  const game = await (await get('/index.html')).text()
  assert.match(game, /id="game"/)
  if (dev) assert.match(game, /@vite\/client/)
  assert.equal((await get('/server/game.ts')).status, 404)
  const log = []
  browser = await engine.launch({
    headless: true,
    ...(engine === chromium
      ? {
          channel: 'chromium',
          args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist']
        }
      : {})
  })
  // A transformed image used to become the scroll anchor during reload.
  // Re-check after the opening motion, including at a tablet aspect ratio.
  for (const [width, height] of [
    [1280, 800],
    [768, 1024]
  ]) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.goto(server.url + '/#characters')
    for (let load = 0; load < 2; load++) {
      if (load) await page.reload()
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(1050)
      const offset = await page.evaluate(
        () =>
          document.querySelector('#characters').getBoundingClientRect().top -
          document.querySelector('header').getBoundingClientRect().height
      )
      assert(Math.abs(offset) < 2, 'Chapter offset after navigation or reload: ' + offset)
    }
    await page.close()
  }
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: phone,
      isMobile: phone,
      deviceScaleFactor: phone ? 2 : 1,
      reducedMotion: phone ? 'reduce' : 'no-preference'
    })
    page.setDefaultTimeout(8500)
    const $ = (selector) => page.locator(selector)
    const resolution = async (selector, width, height) => {
      const size = await $(selector).evaluate((v) => [v.videoWidth, v.videoHeight])
      assert.deepEqual(size, [width, height], selector + ' decoded a smaller source')
    }
    const save = async (tag) =>
      page.screenshot({ path: folder + '/' + (phone ? 'phone-' : 'desktop-') + tag + '.jpg', quality: 92 })
    page.on('pageerror', (error) => {
      log.push(error.message)
      console.error(error)
    })
    page.on('response', (r) => {
      if (!r.ok() && r.status() !== 304) {
        log.push(new URL(r.url()).pathname + ' ' + r.status())
        console.error(r.url(), r.status())
      }
    })
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 290))
    })
    const act = async (selector) => (phone ? $(selector).tap() : $(selector).click())
    const drag = async (selector, dx) => {
      const box = await $(selector).boundingBox()
      const x = box.x + box.width * 0.59
      const y = box.y + box.height * 0.5
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + dx, y, { steps: 6 })
      assert.equal(await $('.dragging').count(), 1)
      await page.mouse.up()
      assert.equal(await $('.dragging').count(), 0)
      assert.equal(await $('dialog').isVisible(), false)
    }
    const navigate = async (chapter) => {
      if (phone) await act('#menu')
      await act('#chapters [href="#' + chapter + '"]')
      await page.waitForFunction(
        (id) => document.querySelector('[aria-current=location]')?.getAttribute('href') === '#' + id,
        chapter
      )
      await page.waitForFunction(
        (id) =>
          Math.abs(
            document.getElementById(id).getBoundingClientRect().top -
              document.querySelector('header').getBoundingClientRect().height
          ) < 3 || document.documentElement.scrollHeight - innerHeight - scrollY < 3,
        chapter
      )
      assert.equal(await $('#menu').getAttribute('aria-expanded'), 'false')
    }
    try {
      await page.goto(server.url + '/')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction(() => document.querySelector('#keyart').naturalWidth > 900)
      assert.equal(await $('#keyart').evaluate((img) => img.currentSrc.includes('horizon-portrait')), phone)
      assert(
        await page.evaluate(
          () => document.fonts.check('32px Anton') && document.fonts.check('700 16px "Chakra Petch"')
        )
      )
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), phone ? 390 : 1440)
      assert.equal(await $('html').getAttribute('data-motion'), phone ? 'off' : 'on')
      const first = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .filter((x) => ['audio', 'video'].includes(x.initiatorType))
          .map((x) => x.name)
      )
      assert.deepEqual(first, [], 'Audio or video downloaded before it was needed')
      await page.waitForTimeout(1200)
      await save('home')
      await act('#motion')
      assert.equal(await $('html').getAttribute('data-motion'), phone ? 'on' : 'off')
      await act('#motion')
      if (phone) {
        await $('#menu').focus()
        await page.keyboard.press('Enter')
        assert(
          await $('#chapters a')
            .first()
            .evaluate((a) => document.activeElement === a)
        )
        // A fresh macOS WebKit profile uses Option+Tab to include links.
        await page.keyboard.press(engine === webkit && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab')
        assert(
          await $('#chapters a')
            .nth(1)
            .evaluate((a) => document.activeElement === a)
        )
        await page.keyboard.press('ArrowDown')
        assert(
          await $('#chapters a')
            .nth(2)
            .evaluate((a) => document.activeElement === a)
        )
        await page.keyboard.press('Escape')
        assert.equal(await $('#menu').getAttribute('aria-expanded'), 'false')
        assert(await $('#menu').evaluate((b) => document.activeElement === b))
      }
      await act('#sound')
      await page.waitForFunction(() => document.querySelector('#score').currentTime > 0)
      await act('#watch')
      await page.waitForFunction(() => document.querySelector('dialog video').currentTime > 1)
      assert(await page.evaluate(() => document.querySelector('#score').paused))
      assert.equal(await $('dialog video').evaluate((v) => Math.round(v.duration)), 42)
      await resolution('dialog video', 3840, 1728)
      await page.waitForFunction(
        () => document.querySelector('dialog video').textTracks[0]?.cues?.length === 13
      )
      await save('trailer')
      await $('dialog video').evaluate((v) => (v.currentTime = 39))
      await page.waitForFunction(() => document.querySelector('dialog video').currentTime > 39.25)
      if (phone) await act('.player-bar button')
      else await page.keyboard.press('Escape')
      await page.waitForFunction(
        () => !document.querySelector('dialog').open && !document.querySelector('#score').paused
      )
      await act('#sound')
      assert(await page.evaluate(() => document.querySelector('#score').paused))
      console.log(mode, engine.name(), phone ? 'phone' : 'desktop', 'trailer + sound passed')
      await navigate('story')
      await act('#call')
      await page.waitForFunction(
        () => parseFloat(document.querySelector('.wave').style.getPropertyValue('--progress')) > 7
      )
      assert.equal((await $('.halo .frequency path').getAttribute('d')) !== null, !phone)
      assert.equal(await $('.halo').evaluate((x) => x.style.getPropertyValue('--level') !== ''), !phone)
      assert(await $('#score').evaluate((score) => score.paused))
      assert.match(await $('#transcript .now').textContent(), /ambulance/)
      await save('call')
      if (phone) {
        await act('#call')
      } else {
        await page.waitForFunction(() =>
          document.querySelector('#transcript .now')?.textContent.includes('stay on')
        )
        await page.waitForFunction(() =>
          document.querySelector('#transcript .now')?.textContent.includes('hear you')
        )
        await page.waitForFunction(() => document.querySelector('#call').ariaPressed === 'false')
      }
      assert.equal(await $('#call').getAttribute('aria-pressed'), 'false')
      assert.equal(await $('.halo .frequency path').getAttribute('d'), null)
      assert.equal(await $('.halo').evaluate((x) => x.style.getPropertyValue('--level')), '')
      assert.equal(await $('#transcript .now').count(), 0)
      await navigate('characters')
      await page.waitForTimeout(1000)
      if (!phone) {
        await drag('.backdrop', -120)
        assert.equal(await $('.dossier').getAttribute('data-character'), 'atlas')
        assert.equal(await $('.portrait canvas').count(), 1)
        // Interrupt an unfinished scan. Only the last selection should survive.
        await page.evaluate(() => {
          const buttons = document.querySelectorAll('.profile')
          for (const i of [2, 1, 3, 0]) buttons[i].click()
        })
        assert.equal(await $('.portrait canvas').count(), 1)
        await page.waitForFunction(() => !document.querySelector('.portrait canvas'))
        assert.equal(await $('.model:not([hidden])').count(), 1)
        assert.equal(
          await $('.model:not([hidden])').evaluate((img) => getComputedStyle(img).clipPath),
          'none'
        )
        assert.equal(await $('.dossier').getAttribute('data-character'), 'ada')
      }
      if (!phone) await act('#sound')
      for (const [i, key] of ['ada', 'atlas', 'eve', 'operator'].entries()) {
        await act('.profile[aria-label="' + (key[0].toUpperCase() + key.slice(1)) + '"]')
        assert.equal(await $('.dossier').getAttribute('data-character'), key)
        assert.equal(await $('.profile[aria-pressed=true]').count(), 1)
        if (phone) assert.equal(await $('.portrait canvas').count(), 0)
        assert.equal(await $('.listen-icon .frequency path').getAttribute('d'), null)
        await page.waitForTimeout(550)
        await save(key)
        if (i < 3) {
          await act('.voice')
          await page.waitForTimeout(260)
          assert.equal(await $('.voice').getAttribute('aria-pressed'), 'true')
          assert.equal((await $('.listen-icon .frequency path').getAttribute('d')) !== null, !phone)
          if (!phone) await page.waitForFunction(() => document.querySelector('#score').volume < 0.3)
        } else assert(await $('.join').isVisible())
      }
      if (!phone) {
        await page.waitForFunction(() => document.querySelector('#score').volume > 0.7)
        await act('#sound')
      }
      await act('.roster .next')
      assert.equal(await $('.dossier').getAttribute('data-character'), 'ada')
      await $('.profile').nth(0).focus()
      await page.keyboard.press('ArrowLeft')
      assert.equal(await $('.dossier').getAttribute('data-character'), 'operator')
      const session = phone && engine === chromium ? await page.context().newCDPSession(page) : null
      const swipe = async (y, cancel = false) => {
        const send = (type, x) =>
          session.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: x === undefined ? [] : [{ x, y }]
          })
        await send('touchStart', 295)
        await send('touchMove', 145)
        await send(cancel ? 'touchCancel' : 'touchEnd')
      }
      if (session) {
        await swipe(253)
        assert.equal(await $('.dossier').getAttribute('data-character'), 'ada')
      }
      console.log(mode, engine.name(), 'characters + radio passed')
      await navigate('gameplay')
      await page.waitForTimeout(980)
      for (const key of ['negotiate', 'explore', 'investigate', 'override']) {
        assert.equal(await $('.featured').getAttribute('data-shot'), key)
        if (phone) assert(await $('.featured video').evaluate((v) => v.paused))
        else
          await page.waitForFunction(
            () =>
              !document.querySelector('.featured video').paused &&
              document.querySelector('.featured video').currentTime > 0.08 &&
              Number(
                document.querySelector('.pagination [aria-pressed=true]').style.getPropertyValue('--played')
              ) > 0
          )
        assert.equal(
          await $('video').evaluateAll((videos) => videos.filter((v) => !v.paused).length),
          phone ? 0 : 1
        )
        assert.equal(await $('.pagination button[aria-pressed=true]').count(), 1)
        if (!phone) await resolution('.featured video', 3840, 2160)
        assert.deepEqual(await $('.featured img').evaluate((v) => [v.naturalWidth, v.naturalHeight]),
          [3840, 2160], key + ' poster')
        await save(key)
        await act('.gallery .next')
        await page.waitForTimeout(700)
      }
      if (!phone) {
        await drag('.featured', -120)
        assert.equal(await $('.featured').getAttribute('data-shot'), 'explore')
        await page.waitForTimeout(700)
        await drag('.featured', 18)
        assert.equal(await $('.featured').getAttribute('data-shot'), 'explore')
        await drag('.featured', 115)
        assert.equal(await $('.featured').getAttribute('data-shot'), 'negotiate')
        await page.waitForTimeout(700)
      } else {
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await page.waitForFunction(() => document.querySelector('.featured.playing video')?.currentTime > 0)
        if (session) {
          const box = await $('.featured').boundingBox()
          const y = Math.round(box.y + box.height / 2)
          await swipe(y, true)
          assert.equal(await $('.dragging').count(), 0)
          assert.equal(await $('.featured').getAttribute('data-shot'), 'negotiate')
          await swipe(y)
          assert.equal(await $('.featured').getAttribute('data-shot'), 'explore')
          assert.equal(await $('dialog').isVisible(), false)
          await act('.pagination button:first-child')
        }
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.waitForFunction(() => document.documentElement.dataset.motion === 'off')
        assert(await $('.featured video').evaluate((video) => video.paused))
        assert.equal(
          await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
          0
        )
      }
      await act('.featured')
      await page.waitForFunction(() => document.querySelector('dialog video').currentTime > 0.2)
      await resolution('dialog video', 3840, 2160)
      await act('.player-bar button')
      await act('.reel .following')
      assert.equal(await $('.featured').getAttribute('data-shot'), 'explore')
      await act('.pagination button:last-child')
      assert.equal(await $('.featured').getAttribute('data-shot'), 'override')
      assert.equal(await $('.notice').textContent(), '')
      assert(
        await page.evaluate(() =>
          Array.from(document.images)
            .filter((img) => img.getClientRects().length > 0)
            .every((img) => img.naturalWidth > 0)
        )
      )
      await act('.back-top')
      await page.waitForFunction(() => scrollY < 2)
      console.log(mode, engine.name(), 'gallery + navigation passed')
      await act('header .play-now')
      await page.waitForURL(server.url + '/index.html')
      await $('[data-go=start]').waitFor()
      if (engine === chromium) {
        await act('[data-go=start]')
        await $('#opening').waitFor()
        await page.waitForFunction(() => document.querySelector('#opening video').currentTime > 0)
        await resolution('#opening video', 4096, 2160)
        await act('[data-go=skip-film]')
        await $('#hud').waitFor({ timeout: 90000 })
        if (phone) await $('.touch-radio').waitFor()
        await save('game')
      }
      console.log(mode, engine.name(), 'game handoff passed')
    } catch (error) {
      await save('error').catch(() => {})
      console.error(
        page.url(),
        await page.evaluate(() => ({
          scrollY,
          heading: document.querySelector('h1')?.innerText,
          media: [...document.querySelectorAll('video,audio')].map((el) => [
            el.className,
            el.readyState,
            el.currentTime,
            el.error?.message
          ])
        }))
      )
      throw error
    } finally {
      await page.close()
    }
  }
  assert.deepEqual(log, [])
} finally {
  await browser?.close()
  await server.close()
}
