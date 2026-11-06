import test from 'node:test'
import assert from 'node:assert/strict'
import { controllerLaneEvents, controllerValueMax, editMidiControls, orderedMidiControls, parseSysExPayload } from '../src/shared/music/midiControllers'
import { applyMusicCommand, emptyMusicSection, readMusic } from '../src/shared/music/model'
import type { MidiClip, MidiControl } from '../src/shared/music/midi'
import * as store from '../src/renderer/src/store/project'
import { midiControlCommand } from '../src/renderer/src/store/musicEdits'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

const events = (): MidiControl[] => [
  {id:'sustain',tick:240,channel:0,type:'cc',number:64,value:127,futureCC:{keep:true}},
  {id:'program',tick:120,channel:15,type:'program',value:127,futureProgram:[1,2]},
  {id:'sysex',tick:120,channel:0,type:'sysex',data:[0x7d,1,0,127],opaque:{keep:'private-controller-marker'}},
  {id:'bend',tick:360,channel:15,type:'pitchBend',value:16383},
  {id:'pressure',tick:480,channel:2,type:'channelPressure',value:127},
  {id:'poly',tick:600,channel:3,type:'polyPressure',number:61,value:64}
]
const clip = (): MidiClip => ({id:'c',trackId:'m',startTick:960,lengthTicks:1920,notes:[{id:'note',tick:0,duration:120,channel:0,pitch:60,velocity:100,futureNote:true}],events:events(),futureClip:true})
const section = () => ({...emptyMusicSection(),tracks:[{id:'m',type:'midi',name:'Data',gainDb:0,pan:0,mute:false,solo:false}],midi:{formatVersion:1,clips:[clip()],futureData:true}})

test('controller event edits preserve unknown fields, notes, source order and SysEx bytes', () => {
  const c=clip(),before=structuredClone(c)
  const result=applyMusicCommand(section(),editMidiControls(c,{type:'change',id:'sustain',values:{tick:0,channel:1,number:64,value:0}}));assert.ok(result.ok)
  const next=result.section.midi!.clips[0]
  assert.deepEqual(c,before);assert.deepEqual(next.notes,before.notes);assert.deepEqual(next.events[0].futureCC,{keep:true})
  assert.deepEqual(next.events[2],before.events[2]);assert.equal(result.section.midi!.futureData,true)
  assert.deepEqual(next.events.map(e=>e.id),before.events.map(e=>e.id))
  const forged=applyMusicCommand(section(),editMidiControls(c,{type:'change',id:'sustain',values:{tick:0,channel:0,value:64,type:'sysex',futureCC:'overwrite'} as never}));assert.ok(forged.ok)
  assert.equal(forged.section.midi!.clips[0].events[0].type,'cc');assert.deepEqual(forged.section.midi!.clips[0].events[0].futureCC,{keep:true})
})
test('controller boundary/routing/duplicate failures are whole-result refusals', () => {
  const c=clip(),before=structuredClone(c)
  for(const values of [{tick:-1,channel:0},{tick:1921,channel:0},{tick:0.5,channel:0},{tick:0,channel:16},{tick:0,channel:0,number:128},{tick:0,channel:0,value:128}])assert.throws(()=>editMidiControls(c,{type:'change',id:'sustain',values}))
  assert.throws(()=>editMidiControls(c,{type:'change',id:'bend',values:{tick:0,channel:0,value:16384}}))
  assert.throws(()=>editMidiControls(c,{type:'change',id:'sysex',values:{tick:0,channel:0,data:[0xf0]}}))
  assert.throws(()=>editMidiControls(c,{type:'delete',ids:['missing']}));assert.throws(()=>editMidiControls(c,{type:'delete',ids:['bend','bend']}))
  assert.throws(()=>editMidiControls(c,{type:'add',event:{...c.events[0],id:'note'}}))
  assert.deepEqual(c,before)
})
test('ordered event list is stable at equal ticks, lane filters exact channel/number and uses full pitch-bend range', () => {
  const c=clip(),before=structuredClone(c)
  assert.deepEqual(orderedMidiControls(c).map(e=>e.id),['program','sysex','sustain','bend','pressure','poly'])
  assert.deepEqual(controllerLaneEvents(c,{type:'cc',channel:0,number:64},240,241).map(e=>e.id),['sustain'])
  assert.equal(controllerLaneEvents(c,{type:'cc',channel:1,number:64},0,1920).length,0)
  assert.equal(controllerLaneEvents(c,{type:'cc',channel:0,number:1},0,1920).length,0)
  assert.equal(controllerLaneEvents(c,{type:'cc',channel:0,number:64},0,240).length,0)
  assert.equal(controllerValueMax('pitchBend'),16383);assert.equal(controllerValueMax('program'),127);assert.deepEqual(c,before)
})
test('SysEx7 parser is exact and bounded, never truncates or accepts status/frame bytes', () => {
  assert.deepEqual(parseSysExPayload('7d 01\n00 7F'),[125,1,0,127]);assert.deepEqual(parseSysExPayload(''),[])
  assert.equal(parseSysExPayload(Array(4096).fill('7f').join(' ')).length,4096)
  for(const text of ['F0 7d 01 F7','80','0','0x7f','7g',Array(4097).fill('00').join(' '),' '.repeat(12289)])assert.throws(()=>parseSysExPayload(text))
})
test('controller add/change/delete use guarded single project undo and refuse stale forms/new documents', () => {
  const load=()=>store.load({...store.emptyProject(DEFAULT_RENDER_SETTINGS),music:section()},null)
  load()
  for(const edit of [
    {type:'add',event:{id:'modulation',type:'cc',tick:120,channel:0,number:1,value:70}},
    {type:'change',id:'sysex',values:{tick:720,channel:1,data:[125,2,3]}},
    {type:'delete',ids:['sustain','bend']}
  ] as const){
    const before=store.getState().project,c=(before.music as ReturnType<typeof section>).midi.clips[0],serial=store.getDocumentSerial()
    assert.equal(midiControlCommand(c,edit as Parameters<typeof editMidiControls>[1],serial),null)
    const after=store.getState().project;assert.equal(after.media,before.media);assert.equal(after.arrangement,before.arrangement)
    assert.match(midiControlCommand(c,{type:'delete',ids:['program']},serial)!,/changed/)
    assert.equal(store.undoScope('music'),true);assert.deepEqual(store.getState().project.music,before.music);store.redo();assert.deepEqual(store.getState().project.music,after.music)
  }
  const old=(store.getState().project.music as ReturnType<typeof section>).midi.clips[0],serial=store.getDocumentSerial();load()
  assert.match(midiControlCommand(old,{type:'delete',ids:['program']},serial)!,/changed/)
})
test('unsupported future message types remain intact and make music read-only', () => {
  const raw=section();(raw.midi.clips[0].events[0] as unknown as {type:string}).type='future-midi-message'
  const before=structuredClone(raw)
  assert.equal(readMusic(raw).status,'corrupt')
  assert.equal(applyMusicCommand(raw,{op:'midi',command:{op:'removeClip',id:'c'}}).ok,false)
  assert.deepEqual(raw,before)
})
