import test from 'node:test'
import assert from 'node:assert/strict'
import * as store from '../src/renderer/src/store/project'
import { startRecording, stopRecording, addRecordedTake } from '../src/renderer/src/store/musicRecord'
import { emptyMusicSection } from '../src/shared/music/model'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import type { DomainRecord } from '../src/shared/library'

const project=()=>({...store.emptyProject(DEFAULT_RENDER_SETTINGS),music:{...emptyMusicSection(),futureMusic:{keep:true}}})
const take=()=>({id:'ab'.repeat(16),tracks:[{track:0,takes:[{file:'C:\\isolated\\recorded.wav',timelinePos:0,frames:48000,channels:1,sampleRate:48000,cycle:0}]}]})
const record=(id:string)=>({id,kind:'project'} as DomainRecord)
const deferred=()=>{let resolve!:(reply:unknown)=>void;const promise=new Promise<unknown>(r=>{resolve=r});return{promise,resolve}}

test('document serial changes only on actual load or protection-domain change, before store listeners run',()=>{
  const boundaries:store.DocumentBoundary[]=[],seen:number[]=[]
  const off=store.onDocumentBoundary(boundary=>boundaries.push(boundary)),offState=store.subscribe(()=>{seen.push(store.getDocumentSerial());if(seen.length===1)assert.equal(boundaries.length,1,'boundary callback precedes ordinary store subscribers')})
  try{
    const before=store.getDocumentSerial();store.load(project(),null)
    assert.equal(store.getDocumentSerial(),before+1);assert.equal(seen[0],before+1)
    store.setName('named');store.markSaved('C:\\isolated\\project.json');store.edit('title',p=>{p.seed++})
    store.undo();store.redo();assert.equal(store.getDocumentSerial(),before+1)
    const domain=record('ab'.repeat(16));store.setProtection(domain)
    assert.equal(store.getDocumentSerial(),before+2)
    store.setProtection({...domain,changedAt:'rewrapped'});assert.equal(store.getDocumentSerial(),before+2)
    store.setProtection(null);assert.equal(store.getDocumentSerial(),before+3)
    const state=store.getState();store.mirror(state);assert.equal(store.getDocumentSerial(),before+3)
    store.load(state.project,state.filePath);assert.equal(store.getDocumentSerial(),before+4)
    assert.equal(boundaries.length,4);assert.deepEqual(boundaries.map(b=>b.protectionId),[null,domain.id,null,null])
    assert.equal('documentSerial' in store.getState().project,false,'ephemeral identity never changes project JSON')
  }finally{off();offState()}
})

test('delayed recording stop never inserts clips into a newly loaded document and preserves both documents',async()=>{
  store.load(project(),null);const original=store.getState().project
  assert.equal((await startRecording(async()=>({ok:true}))).ok,true)
  const pending=deferred(),stopping=stopRecording(()=>pending.promise)
  store.load(project(),null);const next=store.getState().project
  pending.resolve({ok:true,take:take()})
  const result=await stopping
  assert.match(result.message,/kept for recovery/);assert.equal(store.getState().project,next)
  assert.equal(store.getState().undoLabel,null);assert.equal((original.music as {tracks:unknown[]}).tracks.length,0)
})

test('a take started before a document/protection switch refuses placement even when stop starts after switching',async()=>{
  for(const change of [()=>store.load(project(),null),()=>store.setProtection(record('cd'.repeat(16)))]){
    store.load(project(),null);await startRecording(async()=>({ok:true}));change()
    const before=store.getState().project
    const result=await stopRecording(async()=>({ok:true,take:take()}))
    assert.match(result.message,/no clips were added/);assert.equal(store.getState().project,before)
  }
})

test('same-document stop creates one undo; a failed stop preserves origin for a safe retry',async()=>{
  store.load(project(),null);const before=store.getState().project
  await startRecording(async()=>({ok:true}))
  assert.equal((await stopRecording(async()=>({ok:false,error:'retry stop'}))).reply.ok,false)
  const result=await stopRecording(async()=>({ok:true,take:take()}))
  assert.match(result.message,/Added 1 recorded clip/);assert.equal(store.getState().undoLabel,'Record')
  assert.deepEqual(store.getState().project.music!.futureMusic,{keep:true})
  assert.equal(store.undoScope('music'),true);assert.deepEqual(store.getState().project,before)
})

test('unverified origin and stale start response retain audio without inventing placement permission',async()=>{
  store.load(project(),null);const before=store.getState().project
  assert.match(addRecordedTake(take(),null),/unverified/);assert.equal(store.getState().project,before)
  const pending=deferred(),starting=startRecording(()=>pending.promise)
  store.load(project(),null);const next=store.getState().project
  pending.resolve({ok:true});await starting
  assert.match((await stopRecording(async()=>({ok:true,take:take()}))).message,/no clips were added/)
  assert.equal(store.getState().project,next)
})

test('a delayed project-protection result cannot change another document or emit a new boundary',()=>{
  store.load(project(),null);const old=store.getDocumentSerial();store.load(project(),null)
  const current=store.getState(),serial=store.getDocumentSerial()
  assert.equal(store.setProtection(record('ab'.repeat(16)),old),false)
  assert.equal(store.getState(),current);assert.equal(store.getDocumentSerial(),serial)
})
