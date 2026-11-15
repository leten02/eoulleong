import test from 'node:test';
import assert from 'node:assert/strict';
import {proposeReturn,acceptReturn} from '../src/returnJourney.ts';
import {makeAuthResume} from '../src/onboarding.ts';
const ride={mode:'passenger',destination:'대전 동구',time:'20:50',sameGender:false,seats:2};
test('a proposal alone and either single acceptance never finalize a ride',()=>{
 const proposed=proposeReturn(ride,'d1');assert.equal(proposed.driverId,undefined);
 const mine=acceptReturn(proposed,'self',true,true);assert.equal(mine.driverId,undefined);assert.equal(mine.proposal.myAccepted,true);
 const peer=acceptReturn(proposed,'sample-peer',true,true);assert.equal(peer.driverId,undefined);assert.equal(peer.proposal.peerAccepted,true);
 const ready=acceptReturn(mine,'sample-peer',true,true);assert.equal(ready.driverId,'d1');assert.equal(proposed.proposal.peerAccepted,false);
});
test('unverified and stale incompatible proposals cannot be accepted by either side',()=>{
 const proposed=proposeReturn(ride,'d1');for(const actor of ['self','sample-peer']){assert.throws(()=>acceptReturn(proposed,actor,false,true));assert.throws(()=>acceptReturn(proposed,actor,true,false))}
});
test('driver and passenger confirmations use their own side without silently adding people',()=>{
 const driver=proposeReturn({...ride,mode:'driver',seats:1},'p1');const peer=acceptReturn(driver,'sample-peer',true,true);assert.deepEqual(peer.passengerIds,[]);
 const ready=acceptReturn(peer,'self',true,true);assert.deepEqual(ready.passengerIds,['p1']);assert.equal(ready.driverId,undefined);
});
test('authentication return preserves the chosen activity without admitting unknown activity values',()=>{
 const profile={nickname:'',area:'',workplace:'',gender:'',vehicle:false,seats:2,evidence:'',verification:'none'};
 const persona={name:'감자',avatar:'grape',nameMode:'nickname',mood:''};
 assert.equal(makeAuthResume('today','join',profile,persona,1000,'보드게임 한 판').activity,'보드게임 한 판');
 assert.equal(makeAuthResume('today','join',profile,persona,1000,'untrusted').activity,undefined);
});
test('additional passenger consent keeps existing confirmed passengers and enforces seat capacity',()=>{
 const existing={...ride,mode:'driver',seats:2,passengerIds:['p1']};const proposed=proposeReturn(existing,'p2');assert.deepEqual(proposed.passengerIds,['p1']);
 const mine=acceptReturn(proposed,'self',true,true);assert.deepEqual(mine.passengerIds,['p1']);
 const both=acceptReturn(mine,'sample-peer',true,true);assert.deepEqual(both.passengerIds,['p1','p2']);
 assert.throws(()=>acceptReturn({...proposed,seats:1,proposal:{...proposed.proposal,myAccepted:true}},'sample-peer',true,true));
});
test('the first acceptance of an additional passenger is still pending even when someone else is confirmed',async()=>{
 const {isProposalConfirmed}=await import('../src/returnJourney.ts');
 const second=proposeReturn({...ride,mode:'driver',seats:2,passengerIds:['p1']},'p2');
 const mine=acceptReturn(second,'self',true,true);assert.equal(isProposalConfirmed(mine),false);assert.deepEqual(mine.passengerIds,['p1']);
 assert.equal(isProposalConfirmed(acceptReturn(mine,'sample-peer',true,true)),true);
});
