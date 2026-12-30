import {isAgent, type Agent} from '../../shared/site.ts'
import type {Outcome} from '../../shared/story/protocol.ts'
import type {enableAnalytics} from '../analytics.ts'
import type {FilmName} from './film.ts'

export type Entry = 'begin' | 'new_case' | 'replay' | 'resume'
type FilmResult = 'completed' | 'skipped' | 'failed'
const methods = {isolated: 'two_votes', shutdown: 'switch', released: 'timeout'} as const
const elapsed = (t: number) => t < 60 ? 'under_1m' : t < 180 ? '1-3m' : t < 300 ? '3-5m' : t < 600 ? '5-10m' : '10m'

// Only fixed categories cross this boundary. Never pass a story, log entry,
// transcript, save, error, or a radio payload to the analytics SDK.
export class GameAnalytics {
  private readonly send: ReturnType<typeof enableAnalytics>
  private entry?: Entry
  private active = false
  private contacted = false
  private voted = false
  private picked = false
  private film?: {film: FilmName; replay: boolean; started: boolean}

  constructor(send: ReturnType<typeof enableAnalytics>) {
    this.send = send
  }

  request(entry: Entry) {
    this.entry = entry
    this.active = false
    this.send?.('Shift requested', {entry})
  }

  ready(contacted: boolean, voted: boolean, picked: boolean) {
    if (!this.entry || this.active) return
    this.active = true
    // A restored shift may already have reached any of these milestones.
    this.contacted = contacted
    this.voted = voted
    this.picked = picked
    this.send?.(this.entry === 'resume' ? 'Shift resumed' : 'Shift started', {entry: this.entry})
  }

  loadFailed(recovering: boolean) {
    this.send?.('Load failed', {recovering})
  }

  contact(agent: Agent, input: 'text' | 'voice') {
    if (!this.active || this.contacted || !isAgent(agent)) return
    this.contacted = true
    this.send?.('First conversation', {agent, input})
  }

  vote(agent: Agent) {
    if (!this.active || this.voted || !isAgent(agent)) return
    this.voted = true
    this.send?.('First no vote', {agent})
  }

  discovery() {
    if (!this.active || this.picked) return
    this.picked = true
    this.send?.('First discovery')
  }

  end(result: Outcome, seconds: number) {
    if (!this.active) return
    this.active = false
    this.send?.('Shift ended', {
      outcome: result === 'released' ? 'blackout' : 'daybreak',
      method: methods[result], elapsed: elapsed(seconds), contacted: this.contacted
    })
  }

  quit(seconds: number) {
    if (!this.active) return
    this.active = false
    this.send?.('Shift quit', {elapsed: elapsed(seconds), contacted: this.contacted})
  }

  openFilm(film: FilmName, replay: boolean) {
    this.film = {film, replay, started: false}
  }

  bypass(film: FilmName) {
    this.send?.('Film bypassed', {film})
  }

  playing() {
    if (!this.film || this.film.started) return
    this.film.started = true
    const {film, replay} = this.film
    this.send?.('Film started', {film, replay})
  }

  closeFilm(result: FilmResult, position: number) {
    if (!this.film) return
    const {film, replay, started} = this.film
    this.film = undefined
    if (result === 'skipped') {
      const at = !started ? 'before_start' : position < 5 ? '0-5s' : position < 15 ? '5-15s' : '15-30s'
      this.send?.('Film skipped', {film, replay, at})
    } else {
      this.send?.(result === 'completed' ? 'Film completed' : 'Film failed', {film, replay})
    }
  }
}
