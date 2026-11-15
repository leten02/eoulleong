// Focused browser regressions for first-visit failures found on 2026-11-14.
// Uses local synthetic guest data only. No real Kakao identity is forged.
import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {initial} from '../src/data.ts';
const browser=process.env.GSTACK_BROWSE||join(homedir(),'.codex/skills/gstack/browse/dist/browse');
const origin=process.argv[2]||'http://127.0.0.1:5174';
if(!['127.0.0.1','localhost'].includes(new URL(origin).hostname))throw Error('Local synthetic data only.');
let checks=0;
function run(...a){const r=spawnSync(browser,a,{encoding:'utf8'});if(r.status||/^ERROR:|Selector matched multiple|is stale/m.test(r.stdout))throw Error(r.stdout||r.stderr);return r.stdout.trim()}
function js(e){return JSON.parse(run('js',`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({value:(${e})}))))`)).value}
function assert(v,m){if(!v)throw Error(m);checks++}
function click(s){run('click',s)}
function go(page){run('goto',origin+'/#'+page);run('wait','.main')}
function state(){return js('JSON.parse(localStorage.getItem("eoulleong-pilot-v2"))')}
function select(name,text){click(`select[name=${name}]+button`);const index=js(`Array.from(document.querySelectorAll('.select-field-options>button')).findIndex(b=>b.textContent.trim()===${JSON.stringify(text)})`);if(index<0)throw Error('Missing option '+text);click('.select-field-options>button:nth-of-type('+(index+1)+')');js('true')}
function openJoin(){click('.hub-feature>.btn');click('.program-detail>.btn.primary');if(js('!!document.querySelector(".guest-preview")'))click('.guest-preview')}
for(const width of [390,1440]){
 run('viewport',`${width}x844`);go('today');run('js','localStorage.removeItem("eoulleong-pilot-v2");localStorage.setItem("eoulleong-intro-seen","1");sessionStorage.removeItem("eoulleong-auth-resume");Object.keys(sessionStorage).filter(k=>k.startsWith("eoulleong-join-draft:eoulleong-pilot-v2:")).forEach(k=>sessionStorage.removeItem(k));location.reload()');run('wait','.home-cover');
 go('benefits');go('today');click('.hub-feature>.btn');run('back');
 assert(js('location.hash')==='#today','Back left the current page instead of dismissing the sheet.');assert(!js('!!document.querySelector("dialog[open]")'),'Back left a modal open.');
 openJoin();run('fill','input[name=nickname]','복원친구'+width);click('input[name=activity][value="보드게임 한 판"]');click('.character-accessories button[aria-label="책 한 권"]');run('press','Escape');js('true');openJoin();
 assert(js('document.querySelector("input[name=activity]:checked").value')==='보드게임 한 판','Closing enrollment reset the chosen activity.');assert(js('!!document.querySelector(".participant-stage .look-book")'),'Closing lost the accessory.');
 click('.participation-form>.btn.primary');click('.return-mode>button:nth-of-type(2)');select('join-destination','대전 동구');select('join-seats','3자리');click('.participation-form>.checkbox-row input');select('join-gender','여성');
 run('js','location.reload()');run('wait','.home-cover');openJoin();
 assert(js('document.querySelector("input[name=nickname]").value')==='복원친구'+width,'Refresh lost the alias.');assert(js('document.querySelector("input[name=activity]:checked").value')==='보드게임 한 판','Refresh lost the activity.');assert(js('!!document.querySelector(".participant-stage .look-book")'),'Refresh lost the accessory.');click('.participation-form>.btn.primary');
 assert(js('document.querySelector(".return-mode>button:nth-of-type(2)").getAttribute("aria-pressed")')==='true','Refresh lost the explicit driver choice.');assert(js('document.querySelector("select[name=join-destination]").value')==='대전 동구','Refresh lost the destination.');assert(js('document.querySelector("select[name=join-seats]").value')==='3','Refresh lost the seats.');assert(js('document.querySelector(".participation-form>.checkbox-row input").checked'),'Refresh lost the same-gender condition.');assert(js('document.querySelector("select[name=join-gender]").value')==='여성','Refresh lost the condition gender.');
 run('back');assert(js('location.hash')==='#today'&&!js('!!document.querySelector("dialog[open]")'),'Back from return input did not safely dismiss.');
 // A prepared local fixture isolates the second-passenger UI without pretending real verification.
 const prepared={...structuredClone(initial),profile:{...initial.profile,nickname:'샘플계정',area:'대전 동구',workplace:'체험 근무처',gender:'여성',vehicle:true,seats:2,evidence:'예시.pdf',verification:'verified'},joined:true,participationPersona:{name:'차친구',avatar:'sage',nameMode:'nickname',mood:'',accessory:'walk'},ride:{mode:'driver',destination:'대전 동구',time:'20:50',sameGender:false,seats:2,passengerIds:['p1'],proposal:{candidateId:'p1',myAccepted:true,peerAccepted:true,sample:true}}};
 run('js',`localStorage.setItem('eoulleong-pilot-v2',${JSON.stringify(JSON.stringify(prepared))});location.hash='ride';location.reload()`);run('wait','.next-passenger');click('.next-passenger');
 assert(state().ride.proposal.candidateId==='p2'&&state().ride.passengerIds.length===1,'Additional proposal removed the first confirmed passenger.');click('.return-accept');
 assert(!state().ride.proposal.peerAccepted&&state().ride.passengerIds.length===1,'First consent confirmed the second passenger.');assert(!js('document.querySelector(".toast").textContent.includes("확정했어요")'),'UI falsely announced finalization for the pending passenger.');assert(js('document.querySelector(".return-consents li:last-child svg").classList.contains("lucide-circle")'),'Pending consent was rendered as a completed checkmark.');
 click('.peer-simulation>summary');click('.peer-simulation .btn');assert(state().ride.passengerIds.length===2,'Both acceptances did not finalize the second passenger.');
 go('room');click('.hello-launcher');run('back');assert(js('location.hash')==='#room'&&!js('!!document.querySelector(".greeting-modal")'),'Back from on-site greeting left the room.');
 console.log(`PASS ${width}px: browser back, activity retention, refresh recovery, second-passenger consent and greeting`);
}
// Start tests/fixtures/identity-error-server.mjs before running this section.
run('goto','http://127.0.0.1:5185/#today');run('wait','.home-cover');run('js','localStorage.setItem("eoulleong-intro-seen","1");location.reload()');run('wait','.home-cover');
assert(js('!!document.querySelector(".hub-feature")'),'Authentication outage blocked public browsing.');click('.hub-feature>.btn');click('.program-detail>.btn.primary');run('wait','.kakao-unavailable');assert(js('!!document.querySelector(".kakao-unavailable>.btn")'),'Authentication outage had no retry action.');assert(!js('document.body.innerText.includes("카카오 계정 연결됨")'),'Outage invented a session.');run('screenshot',join(process.cwd(),'.gstack/qa-reports/screenshots/auth-outage-after.png'));run('press','Escape');assert(js('!!document.querySelector(".home-cover")'),'Outage recovery removed public browsing.');
console.log(`PASS ${checks} focused first-visit assertions`);

// Synthetic delayed identity tests callback restoration timing; this is not real Kakao login.
run('goto','http://127.0.0.1:5186/#today');run('wait','.home-cover');run('js','localStorage.setItem("eoulleong-intro-seen","1");sessionStorage.setItem("eoulleong-auth-resume",JSON.stringify({expiresAt:Date.now()+600000,page:"today",intent:"join",draft:{},persona:{name:"지연복원친구",avatar:"sage",nameMode:"nickname",mood:"",accessory:"walk"},activity:"보드게임 한 판"}))');
run('goto','http://127.0.0.1:5186/?auth=success#today');run('wait','.participation-form');assert(js('document.querySelector("input[name=nickname]").value')==='지연복원친구','Delayed identity consumed the callback draft before the session was known.');assert(js('!!document.querySelector(".participant-stage .look-walk")'),'Delayed identity lost the appearance.');assert(js('document.querySelector("input[name=activity]:checked").value')==='보드게임 한 판','Delayed identity lost the chosen activity.');assert(!js('!!sessionStorage.getItem("eoulleong-auth-resume")'),'Callback resume was not consumed after identity became ready.');
console.log(`PASS ${checks} total first-visit assertions including a synthetic delayed callback`);
