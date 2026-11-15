import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOpsDraft,publicView,opsSignature} from '../src/community.ts';
const state=()=>({profile:{nickname:'모아',area:'대전 동구',workplace:'공개하면안되는직장',gender:'여성',vehicle:false,seats:2,evidence:'비공개증명서.pdf',verification:'pending'},joined:false,activity:'같이 저녁 먹기',ride:null,notices:[],coupons:[],feedback:null,attended:false});
test('public view does not disclose work, sex, evidence or private interests',()=>{
 const s=state();s.profile.publicCard={intro:'개인소개',interests:['책'],visible:false,avatar:'sage'};
 const result=publicView(s.profile);
 assert.deepEqual(result,{nickname:'모아',avatar:'sage',intro:'',interests:[]});
 for(const key of ['workplace','gender','area','evidence','verification'])assert.equal(key in result,false);
});
test('only opted-in fields are included in a public introduction',()=>{
 const s=state();s.profile.publicCard={intro:'책 읽는 걸 좋아해요',interests:['책'],visible:true,avatar:'grape'};
 assert.equal(publicView(s.profile).intro,'책 읽는 걸 좋아해요');
 assert.deepEqual(publicView(s.profile).interests,['책']);
});
test('empty and joined counts do not include preview profiles',()=>{
 const s=state();assert.equal(createOpsDraft(s).count,0);s.joined=true;assert.equal(createOpsDraft(s).count,1);
 assert.equal(createOpsDraft(s).mode,'rules-preview');
});
test('wish picks do not become fictitious participants and unknown wishes are ignored',()=>{
 const s=state();s.wishes=['산책','산책','직장을 공개해','커피'];const plan=createOpsDraft(s);
 assert.equal(plan.count,0);assert.deepEqual(plan.wishes,['산책','커피']);
 assert.equal(plan.invitation.includes(s.profile.workplace),false);
 assert.equal(plan.invitation.includes(s.profile.evidence),false);
 assert.match(plan.tasks[0],/개최 확정으로 안내하지/);
});
test('non-public profile preferences are not used by the operations draft',()=>{
 const s=state();s.joined=true;s.profile.publicCard={intro:'',interests:['보드게임'],visible:false,avatar:'grape'};
 assert.deepEqual(createOpsDraft(s).wishes,[]);
});
test('unverified rides, unavailable rides and confirmed rides require different human checks',()=>{
 const s=state();s.joined=true;s.ride={mode:'passenger',destination:'대전 동구',time:'20:50',sameGender:true,seats:2};
 assert.match(createOpsDraft(s).tasks.join(' '),/재직 확인을 마친 뒤/);
 s.ride.status='unavailable';assert.match(createOpsDraft(s).tasks.join(' '),/다른 귀가 방법/);
 delete s.ride.status;s.profile.verification='verified';s.ride.driverId='d1';assert.match(createOpsDraft(s).tasks.join(' '),/연결이 확정/);
});
test('operations drafts have no authority to mutate participation or rides',()=>{
 const s=state();s.joined=true;const before=JSON.stringify(s);createOpsDraft(s);assert.equal(JSON.stringify(s),before);
 const signature=opsSignature(s);s.wishes=['산책'];assert.notEqual(opsSignature(s),signature);
});

test('an explicit next-gathering wish takes precedence over general interests',()=>{
 const s=state();s.joined=true;s.profile.publicCard={intro:'',interests:['보드게임'],visible:true,avatar:'grape'};s.wishes=['산책'];
 assert.match(createOpsDraft(s).invitation,/짧은 산책/);
});
