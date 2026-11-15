import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAuthResume,parseAuthResume} from '../src/onboarding.ts';
const now=1000000;
const draft={nickname:'감자',area:'대전 동구',workplace:'체험 근무처',gender:'여성',vehicle:true,seats:2,evidence:'비공개.pdf',verification:'verified',accessToken:'do-not-copy'};
const persona={name:'수요일',avatar:'sage',nameMode:'nickname',mood:'조용히 듣고 싶어요'};
// Regression: ISSUE-003 — Kakao navigation discarded the form and participation intent.
// Found by /qa on 2026-11-14
// Report: .gstack/qa-reports/qa-report-eoulleong-2026-11-14.md
 test('authentication resume keeps entered fields and intended step without copying verification or tokens',()=>{
 const resume=makeAuthResume('today','join',draft,persona,now);
 assert.equal(resume.intent,'join');assert.equal(resume.page,'today');assert.equal(resume.draft.nickname,'감자');assert.equal(resume.draft.workplace,'체험 근무처');assert.equal(resume.persona.name,'수요일');
 assert.equal(resume.draft.verification,'none');assert.equal(resume.draft.evidence,'');assert.equal('accessToken' in resume.draft,false);assert.equal(draft.verification,'verified');
 });
 test('expired, malformed and foreign redirect targets cannot resume a form',()=>{
 const resume=makeAuthResume('today','join',draft,persona,now);
 assert.equal(parseAuthResume('{broken',now),null);assert.equal(parseAuthResume(JSON.stringify(resume),now+600001),null);assert.equal(parseAuthResume(JSON.stringify({...resume,page:'https://other.test'}),now),null);
 assert.equal(parseAuthResume(JSON.stringify({...resume,expiresAt:now+999999999}),now),null);
 });
 test('returning through authentication preserves an intentionally blank signup rather than inventing an account name',()=>{
 const resume=makeAuthResume('profile',null,{...draft,nickname:'',workplace:'',area:''},persona,now);
 assert.equal(resume.draft.nickname,'');assert.equal(resume.intent,null);assert.equal(resume.draft.area,'');assert.equal(resume.page,'profile');
 });
test('authentication keeps the chosen character accessory and sanitizes unsupported values',()=>{
 const resume=makeAuthResume('today','join',draft,{...persona,accessory:'walk'},now);
 assert.equal(resume.persona.accessory,'walk');
 assert.equal(makeAuthResume('today','join',draft,{...persona,accessory:'external-url'},now).persona.accessory,'wave');
 assert.equal(makeAuthResume('today','join',draft,persona,now).persona.accessory,'wave');
});
