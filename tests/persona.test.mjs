import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyPersona,normalizePersona,participationProfile,conversationQuestions} from '../src/persona.ts';
import {publicView} from '../src/community.ts';
const profile={nickname:'계정이름',workplace:'비공개직장',area:'대전 동구',gender:'여성',evidence:'비공개.pdf',vehicle:false,seats:2,verification:'pending',publicCard:{avatar:'grape',intro:'책 좋아해요',interests:['책'],visible:false}};
test('participation identity overrides the room name without changing account identity',()=>{const persona={name:'수요일감자',avatar:'sage',nameMode:'nickname',mood:''};const view=participationProfile(profile,persona);assert.equal(view.nickname,'수요일감자');assert.equal(view.publicCard.avatar,'sage');assert.equal(profile.nickname,'계정이름');assert.equal(profile.publicCard.avatar,'grape');assert.deepEqual(publicView(view),{nickname:'수요일감자',avatar:'sage',intro:'',interests:[]})});
test('real name is voluntary and uses the same explicit display field',()=>{assert.equal(emptyPersona().nameMode,'nickname');assert.equal(emptyPersona().name,'');assert.equal(normalizePersona({name:'  김하늘  ',avatar:'apricot',nameMode:'name',mood:''}).name,'김하늘');assert.equal(participationProfile(profile).nickname,'계정이름')});
test('saved settings can be reused without mutating last participation',()=>{const previous={name:'감자',avatar:'sage',nameMode:'nickname',mood:''};const next=normalizePersona(previous);next.name='새감자';assert.equal(previous.name,'감자');assert.notEqual(emptyPersona(),emptyPersona())});
test('participation values are bounded and unsupported choices do not persist',()=>{const result=normalizePersona({name:'a'.repeat(30),avatar:'unknown',nameMode:'unknown',mood:'untrusted'});assert.equal(result.name.length,12);assert.equal(result.avatar,'grape');assert.equal(result.nameMode,'nickname');assert.equal(result.mood,'')});
test('conversation prompts adapt to activity and respect quiet participation',()=>{assert.match(conversationQuestions('보드게임 한 판','')[0],/보드게임/);assert.match(conversationQuestions('동네 한 바퀴','')[0],/산책/);assert.match(conversationQuestions('같이 저녁 먹기','조용히 듣고 싶어요')[0],/말없이/);const text=conversationQuestions('같이 저녁 먹기','').join(' ');assert.ok(!text.includes('직장'));assert.ok(!text.includes('실명'))});
test('character accessories migrate old settings and reject unknown artwork choices',()=>{
 const base={name:'오늘친구',avatar:'sage',nameMode:'nickname',mood:''};
 assert.equal(normalizePersona(base).accessory,'wave');
 assert.equal(normalizePersona({...base,accessory:'unknown'}).accessory,'wave');
 for(const accessory of ['wave','meal','book','walk'])assert.equal(normalizePersona({...base,accessory}).accessory,accessory);
 const previous={...base,accessory:'book'};const next=normalizePersona(previous);next.accessory='walk';assert.equal(previous.accessory,'book');
});
