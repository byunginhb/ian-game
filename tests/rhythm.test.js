import { test } from 'node:test'
import { GROOVES, grooveHits } from '../src/lib/rhythmGrooves.js'
import assert from 'node:assert/strict'
import { SHOWS, ROWS, PULSE_GAP, attendance, buildShow, limitPulses, litRows, placeVenue, readShow, runway, spreadRows } from '../src/lib/rhythmShow.js'
import { SONGS, MODES, HOLD_BEATS, parseMelody, buildChart, findHit, judge, starsFor, toMidi, nextOpenNote } from '../src/lib/rhythm.js'

test('song IDs are unique and synthesized melodies line up with their bass', () => {
  assert.equal(SONGS.length, 14)
  assert.equal(new Set(SONGS.map((song) => song.id)).size, 14)
  for (const song of SONGS.filter((song) => !song.videoId)) {
    const { beats } = parseMelody(song.melody)
    const bassBeats = song.bass ? parseMelody(song.bass).beats : song.chords.trim().split(/\s+/).length * song.chordBeats
    assert.equal(beats, bassBeats, song.id)
  }
})

test('charts use all five lanes in time order and kid mode is slower', () => {
  for (const song of SONGS) {
    const adult = buildChart(song, MODES.adult)
    const kid = buildChart(song, MODES.kid)
    if (song.videoId) {
      assert.equal(kid.beatMs, adult.beatMs)
      assert.ok(adult.notes.length > kid.notes.length)
      assert.deepEqual(kid.backing, [])
      assert.equal(song.videoId, 'npjF032TDDQ')
    } else assert.ok(kid.duration > adult.duration)
    assert.ok(adult.notes.every((note, i) => note.lane >= 0 && note.lane <= 4 && (i === 0 || note.time >= adult.notes[i - 1].time)))
    assert.ok(new Set(adult.notes.map((note) => note.lane)).size >= 3, song.id)
  }
})

test('higher notes never sit in a lower lane', () => {
  const { notes } = buildChart(SONGS[0], MODES.adult)
  for (const a of notes) for (const b of notes) if (a.midi > b.midi) assert.ok(a.lane >= b.lane)
})

test('hits pick the nearest open note in the pressed lane only', () => {
  const notes = [{ id: 0, lane: 1, time: 1000 }, { id: 1, lane: 2, time: 1100 }, { id: 2, lane: 1, time: 1500 }]
  assert.equal(findHit(notes, {}, 1, 1050, 140).id, 0)
  assert.equal(findHit(notes, { 0: 'perfect' }, 1, 1050, 140), null)
  assert.equal(findHit(notes, {}, 3, 1100, 140), null)
  assert.equal(findHit(notes, {}, 1, 1450, 140).id, 2)
  assert.equal(judge(40, MODES.adult), 'perfect')
  assert.equal(judge(-80, MODES.adult), 'good')
  assert.equal(judge(150, MODES.adult), null)
  assert.equal(judge(150, MODES.kid), 'good')
})

test('stars and note names', () => {
  assert.equal(toMidi('C4'), 60)
  assert.equal(toMidi('A4'), 69)
  assert.equal(toMidi('Bb3'), 58)
  assert.equal(toMidi('F#4'), 66)
  assert.equal(parseMelody('G4-2/3 E5-2/3 G5-2/3 A5').beats, 3)
  assert.equal(starsFor({ 0: 'perfect', 1: 'perfect' }, 2), 3)
  assert.equal(starsFor({ 0: 'good' }, 2), 0)
  assert.equal(starsFor({}, 0), 0)
})

test('every song picks a drum style that fits its meter, and quiet intros stay drum-free', () => {
  const used = new Set()
  for (const song of SONGS.filter((song) => !song.videoId)) {
    const groove = GROOVES[song.groove]
    assert.ok(groove, song.id)
    used.add(song.groove)
    if (groove.meter) assert.equal(groove.meter, song.meter, song.id)
    const chart = buildChart(song, MODES.adult)
    const drums = chart.backing.filter((event) => event.kind !== 'bass')
    assert.ok(chart.backing.every((event, i) => event.time < chart.duration && (i === 0 || event.time >= chart.backing[i - 1].time)), song.id)
    if (song.drumsFrom) assert.ok(drums.every((event) => event.time >= song.drumsFrom * chart.beatMs - 1e-6), song.id)
  }
  assert.ok(used.size >= 10)
})

test('grooves add a crash on entry and a fill at each 4-bar phrase end', () => {
  const hits = grooveHits('country', 16)
  assert.ok(hits.some((hit) => hit.kind === 'crash' && hit.beat === 0))
  const bar4 = hits.filter((hit) => hit.beat >= 12)
  assert.deepEqual(bar4.filter((hit) => hit.beat >= 15).map((hit) => hit.kind).sort(), ['snare', 'snare', 'snare', 'snare'])
  assert.ok(grooveHits('castle', 48, 24).every((hit) => hit.beat >= 24))
  assert.ok(grooveHits('castle', 48, 24).some((hit) => hit.kind === 'crash' && hit.beat === 24))
  assert.deepEqual(grooveHits('none', 16), [])
  assert.ok(grooveHits('brush', 8).every((hit) => hit.gain < 1 && hit.kind !== 'crash'))
})

test('long notes become hold notes', () => {
  for (const song of SONGS.filter((song) => !song.videoId)) {
    const { notes, beatMs } = buildChart(song, MODES.kid)
    notes.forEach((note) => assert.equal(note.hold, note.length >= HOLD_BEATS * beatMs - 1e-6, song.id))
  }
  assert.ok(buildChart(SONGS.find((song) => song.id === 'saints'), MODES.adult).notes.some((note) => note.hold))
  assert.ok(buildChart(SONGS.find((song) => song.id === 'bowser-castle'), MODES.adult).notes.every((note) => !note.hold))
})

test('kid mode waits for missed notes, adult mode is faster and stricter', () => {
  assert.equal(MODES.kid.waits, true)
  assert.equal(MODES.adult.waits, false)
  assert.ok(MODES.adult.tempo > MODES.kid.tempo && MODES.adult.good < MODES.kid.good && MODES.adult.travel < MODES.kid.travel)
  const notes = [{ id: 0 }, { id: 1 }, { id: 2 }]
  assert.equal(nextOpenNote(notes, { 0: 'perfect', 1: 'late' }), 2)
  assert.equal(nextOpenNote(notes, {}, 1), 1)
  assert.equal(starsFor({ 0: 'late', 1: 'late' }, 2), 1)
})

test('every song has its own stage set and its own pair of lights', () => {
  const shows = SONGS.map((song) => SHOWS[song.id])
  assert.ok(shows.every(Boolean))
  assert.equal(new Set(shows.map((show) => show.set)).size, SONGS.length)
  assert.equal(new Set(shows.map((show) => show.colors.join())).size, SONGS.length)
})

test('light cues sit exactly on the score and never flash more than three times a second', () => {
  for (const song of SONGS) for (const mode of Object.values(MODES)) {
    const chart = buildChart(song, mode), show = buildShow(chart, song.meter)
    const kicks = new Set(chart.backing.filter((event) => ['kick', 'ltom'].includes(event.kind)).map((event) => event.time))
    assert.ok(show.pulses.length > 3, song.id)
    const onBar = (time) => Math.abs(time / show.barMs - Math.round(time / show.barMs)) < 1e-6
    assert.ok(show.pulses.every((time) => kicks.has(time) || onBar(time)), song.id)
    show.lanes.forEach((times, lane) => assert.ok(times.every((time) => chart.notes.some((note) => note.lane === lane && note.time === time)), song.id))
    for (const times of [show.pulses, ...show.lanes]) {
      times.forEach((time, i) => {
        if (i) assert.ok(time - times[i - 1] >= PULSE_GAP)
        assert.ok(times.filter((other) => other >= time && other < time + 1000).length <= 3, song.id)
      })
    }
  }
  assert.deepEqual(limitPulses([0, 100, 350, 600, 700]), [0, 350, 700])
})

test('reading the show peaks on a cue, fades after it and stands still while the song waits', () => {
  const chart = buildChart(SONGS[0], MODES.kid), show = buildShow(chart, 4), first = chart.notes[0]
  const at = readShow(show, first.time)
  assert.equal(at.lanes[first.lane], 1)
  assert.ok(readShow(show, first.time + 300).lanes[first.lane] < .6)
  assert.deepEqual(readShow(show, first.time), readShow(show, first.time))
  assert.equal(readShow(show, -2000).pulse, 0)
})

test('the crowd lights up from the front row and calms down when the combo breaks', () => {
  assert.equal(litRows(0), 0)
  assert.equal(litRows(1), 0)
  assert.equal(litRows(2), 1)
  assert.equal(litRows(500), ROWS)
  for (let combo = 1; combo < 60; combo++) assert.ok(litRows(combo) >= litRows(combo - 1))
  let rows = 0
  for (let i = 0; i < 60 * 3; i++) rows = spreadRows(rows, ROWS, 1 / 60)
  assert.equal(rows, ROWS)
  rows = spreadRows(rows, 0, 1 / 60)
  assert.ok(rows > ROWS - 1 && rows < ROWS)
  for (let i = 0; i < 90; i++) rows = spreadRows(rows, 0, 1 / 60)
  assert.equal(rows, 0)
  assert.ok(attendance(0, 50) < attendance(25, 50))
  assert.equal(attendance(50, 50), 1)
  assert.equal(attendance(0, 0), .55)
})

test('the runway lines up with the pads at the hit line and narrows toward the stage', () => {
  const lane = runway(330, 34)
  assert.equal(lane.project(0).scale, 1)
  assert.ok(Math.abs(lane.project(lane.length).scale - .4) < 1e-9)
  assert.ok(Math.abs(lane.project(lane.length).up - 330) < 1e-6)
})

test('the crowd stays off the runway and the screen stays on the stage at every size', () => {
  for (const [width, height] of [[390, 723], [320, 511], [844, 333], [1440, 843]]) {
    const track = { left: (width - Math.min(560, width)) / 2, width: Math.min(560, width), hit: height * .8 }, floor = height * .36
    const place = placeVenue({ width, height, top: 50, floor, track })
    assert.ok(place.aisle(floor) < place.aisle(track.hit - 1), `${width}`)
    assert.ok(Math.abs(place.aisle(floor) - 4 - track.width * .2) < 2, `${width}`)
    assert.ok(place.led.x >= 0 && place.led.x + place.led.w <= width && place.led.y + place.led.h <= floor)
  }
  assert.ok(placeVenue({ width: 390, height: 723, floor: 200 }).aisle(400) < 0)
})
