import test from 'node:test'
import assert from 'node:assert/strict'
import { ProjectLifetime } from '../src/main/projectLifetime'
import { projectLifetimeToken, type ProjectAdoptionReply } from '../src/shared/projectLifetime'
import { createProjectLifetimeClient } from '../src/renderer/src/store/projectLifetime'
import { Keyring } from '../src/main/keyring'
import { WindowRegistry } from '../src/main/windows'

const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(r=>{resolve=r});return{promise,resolve}}
function fixture(){
  const state={available:true,encrypted:false,appKey:true,owner:1,keys:new Set<string>(),drain:async()=>{}}
  const lifetime=new ProjectLifetime({editorCurrent:id=>id===state.owner,profileAvailable:()=>state.available,profileEncrypted:()=>state.encrypted,appKeyAvailable:()=>state.appKey,projectKeyAvailable:id=>state.keys.has(id),drain:()=>state.drain()})
  return{state,lifetime}
}
const token=(reply:ProjectAdoptionReply)=>{assert.ok(reply.ok);return reply.lifetime}

test('main mints process-local tokens, validates owner/effective scope and returns detached capability data only',async()=>{
  const {lifetime,state}=fixture(),first=token(await lifetime.adopt(1,{serial:1,protectionId:null}))
  assert.ok(projectLifetimeToken(first));assert.equal(lifetime.current(1,first),true);assert.equal(lifetime.current(2,first),false)
  assert.deepEqual(lifetime.scopeFor(1,first),{kind:'plain',domain:null})
  const same=token(await lifetime.adopt(1,{serial:1,protectionId:null,reuse:first}));assert.deepEqual(same,first)
  same.id='ff'.repeat(16);assert.equal(lifetime.current(1,first),true)
  assert.deepEqual(Object.keys(first).sort(),['generation','id'])
  state.encrypted=true;assert.equal(lifetime.current(1,first),false)
  state.appKey=false;assert.equal((await lifetime.adopt(1,{serial:1,protectionId:null})).ok,false)
  state.appKey=true;const app=token(await lifetime.adopt(1,{serial:1,protectionId:null}))
  assert.deepEqual(lifetime.scopeFor(1,app),{kind:'app',domain:'0'.repeat(32)})
  state.available=false;assert.equal(lifetime.scopeFor(1,app),null)
})

test('newer adoption wins while old drain awaits; failure never revives an older grant',async()=>{
  const {lifetime,state}=fixture(),first=token(await lifetime.adopt(1,{serial:1,protectionId:null}))
  const wait=deferred();state.drain=()=>wait.promise
  const older=lifetime.adopt(1,{serial:2,protectionId:null});assert.equal(lifetime.current(1,first),false)
  state.drain=async()=>{};const newer=token(await lifetime.adopt(1,{serial:3,protectionId:null}))
  wait.resolve();assert.equal((await older).ok,false);assert.equal(lifetime.current(1,newer),true)
  state.drain=async()=>{throw Error('private filename must not escape')}
  const failed=await lifetime.adopt(1,{serial:4,protectionId:null})
  assert.equal(failed.ok,false);assert.equal(lifetime.current(1,newer),false);assert.doesNotMatch(JSON.stringify(failed),/private filename/)
})

test('lock, encryption changes and same-webContents reload invalidate delayed or old capabilities',async()=>{
  const {lifetime,state}=fixture(),initial=token(await lifetime.adopt(1,{serial:1,protectionId:null}))
  lifetime.invalidate();state.available=false;assert.equal(lifetime.current(1,initial),false)
  state.available=true;assert.equal(lifetime.current(1,initial),false)
  const wait=deferred();state.drain=()=>wait.promise
  const delayed=lifetime.adopt(1,{serial:2,protectionId:null});lifetime.resetEditor();wait.resolve()
  assert.equal((await delayed).ok,false)
  state.drain=async()=>{};const reloaded=token(await lifetime.adopt(1,{serial:1,protectionId:null}))
  assert.notEqual(reloaded.id,initial.id)
  const changing=deferred();state.drain=()=>changing.promise
  const duringEncryption=lifetime.adopt(1,{serial:2,protectionId:null});state.encrypted=true;changing.resolve()
  assert.equal((await duringEncryption).ok,false)
})

test('a delayed older request cannot reacquire authority or clear a newer protection expectation',async()=>{
  const {lifetime,state}=fixture(),id='ab'.repeat(16);state.keys.add(id)
  const newest=token(await lifetime.adopt(1,{serial:3,protectionId:null}))
  assert.equal((await lifetime.adopt(1,{serial:2,protectionId:id})).ok,false)
  assert.equal(lifetime.current(1,newest),true)
  assert.equal((await lifetime.adopt(1,{serial:3,protectionId:id})).ok,false)
  const mutation=lifetime.beginProtectionChange();lifetime.finishProtectionChange(mutation,{ok:true,protectionId:id})
  assert.equal((await lifetime.adopt(1,{serial:2,protectionId:null})).ok,false)
  assert.equal((await lifetime.adopt(1,{serial:3,protectionId:null})).ok,false)
  assert.equal((await lifetime.adopt(1,{serial:4,protectionId:id})).ok,true)
})

test('a key revoked while drain is pending cannot commit an adopted document',async()=>{
  const {lifetime,state}=fixture(),id='ab'.repeat(16),wait=deferred();state.keys.add(id);state.drain=()=>wait.promise
  const adopting=lifetime.adopt(1,{serial:1,protectionId:id});state.keys.delete(id);wait.resolve()
  assert.equal((await adopting).ok,false)
})

test('actual keyring project-kind and entered-domain checks refuse folder or foreign keys and revoke immediately',async()=>{
  const ring=new Keyring();ring.setKdf({N:1024,r:8,p:1});const entered=new Set<string>()
  const lifetime=new ProjectLifetime({editorCurrent:id=>id===1,profileAvailable:()=>true,profileEncrypted:()=>false,appKeyAvailable:()=>false,projectKeyAvailable:id=>entered.has(id)&&ring.isUnlocked(id,'project'),drain:async()=>{}})
  const off=ring.onLock(ids=>lifetime.invalidateDomains(ids))
  try{
    const project=await ring.create('project','isolated project password'),folder=await ring.create('folder','isolated folder password')
    entered.add(folder.record.id)
    assert.equal((await lifetime.adopt(1,{serial:1,protectionId:folder.record.id})).ok,false)
    assert.equal((await lifetime.adopt(1,{serial:2,protectionId:project.record.id})).ok,false)
    entered.add(project.record.id)
    const grant=token(await lifetime.adopt(1,{serial:2,protectionId:project.record.id}))
    assert.deepEqual(lifetime.scopeFor(1,grant),{kind:'project',domain:project.record.id})
    ring.lock([project.record.id]);assert.equal(lifetime.current(1,grant),false)
    await ring.unlock(project.record,'isolated project password');assert.equal(lifetime.current(1,grant),false)
  }finally{off();ring.lockAll()}
})

test('protection reservations block adoption, enforce same-document outcome and never restore failed tokens',async()=>{
  const {lifetime,state}=fixture(),id='ab'.repeat(16);state.keys.add(id)
  const old=token(await lifetime.adopt(1,{serial:1,protectionId:null})),change=lifetime.beginProtectionChange()
  assert.equal(lifetime.current(1,old),false);assert.throws(()=>lifetime.beginProtectionChange(),/already running/)
  assert.equal((await lifetime.adopt(1,{serial:1,protectionId:null})).ok,false)
  lifetime.finishProtectionChange(change,{ok:true,protectionId:id})
  assert.equal((await lifetime.adopt(1,{serial:1,protectionId:null,reuse:old})).ok,false)
  const protectedGrant=token(await lifetime.adopt(1,{serial:2,protectionId:id}))
  const failed=lifetime.beginProtectionChange();lifetime.finishProtectionChange(failed,{ok:false})
  assert.equal(lifetime.current(1,protectedGrant),false)
  assert.notEqual(token(await lifetime.adopt(1,{serial:2,protectionId:id})).id,protectedGrant.id)
})

test('protecting A completing after B loads cannot retarget B or clear a newer protection reservation',async()=>{
  const {lifetime,state}=fixture(),id='ab'.repeat(16);state.keys.add(id)
  await lifetime.adopt(1,{serial:1,protectionId:null});const a=lifetime.beginProtectionChange()
  assert.equal((await lifetime.adopt(1,{serial:2,protectionId:null})).ok,false)
  lifetime.finishProtectionChange(a,{ok:true,protectionId:id})
  const b=token(await lifetime.adopt(1,{serial:2,protectionId:null}));assert.deepEqual(lifetime.scopeFor(1,b),{kind:'plain',domain:null})
  const newer=lifetime.beginProtectionChange();lifetime.finishProtectionChange(a,{ok:true,protectionId:id})
  assert.equal((await lifetime.adopt(1,{serial:2,protectionId:null})).ok,false)
  lifetime.finishProtectionChange(newer,{ok:false});assert.equal(lifetime.current(1,b),false)
})

test('malformed requests and revoked editor frames cannot manufacture authority',async()=>{
  const {lifetime,state}=fixture()
  for(const raw of [null,{}, {serial:-1,protectionId:null},{serial:1.5,protectionId:null},{serial:1,protectionId:'C:\\secret'},{serial:1,protectionId:'0'.repeat(32)}])assert.equal((await lifetime.adopt(1,raw)).ok,false)
  const grant=token(await lifetime.adopt(1,{serial:1,protectionId:null}))
  state.owner=2;assert.equal(lifetime.current(1,grant),false);assert.equal((await lifetime.adopt(1,{serial:2,protectionId:null})).ok,false)
  const registry=new WindowRegistry<string>();registry.register(1,'editor','editor');registry.register(2,'workspace','view');registry.register(3,'worker','worker')
  const url='file:///C:/app/out/renderer/index.html'
  assert.equal(registry.refusal({id:1,topFrame:true,url},'project:adopt','invoke'),null)
  for(const id of [2,3])assert.ok(registry.refusal({id,topFrame:true,url},'project:adopt','invoke'))
  assert.ok(registry.refusal({id:1,topFrame:false,url},'project:adopt','invoke'))
})

test('renderer cache drops stale responses and always asks main to revalidate a reused token',async()=>{
  let serial=1;const requests:{serial:number;reuse?:unknown}[]=[],wait=deferred()
  const client=createProjectLifetimeClient(()=>({serial,protectionId:null}),async request=>{requests.push(request);if(request.serial===1)await wait.promise;return{ok:true,lifetime:{id:(request.serial===1?'aa':'bb').repeat(16),generation:request.serial}}})
  const old=client.boundary();serial=2;assert.equal((await client.boundary()).ok,true);wait.resolve();assert.equal((await old).ok,false)
  assert.equal((await client.ensure()).ok,true);assert.equal(requests.length,3);assert.deepEqual(requests[2].reuse,{id:'bb'.repeat(16),generation:2})
  client.invalidate();assert.equal((await client.ensure()).ok,true);assert.equal(requests[3].reuse,undefined)
})
