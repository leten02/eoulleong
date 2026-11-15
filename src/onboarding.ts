import type {Page,Profile} from './data';
import type {ParticipationPersona} from './persona';
export const authResumeKey='eoulleong-auth-resume';
const ttl=10*60*1000;
const pages:Page[]=['today','evening','ride','benefits','profile','admin','room'];
const areas=['대전 동구','대전 중구','대전 서구','대전 유성구','대전 대덕구','옥천읍'];
const text=(value:unknown,max:number)=>typeof value==='string'?value.slice(0,max):'';
export type AuthResume={expiresAt:number;page:Page;intent:'join'|null;draft:Profile;persona:ParticipationPersona;activity?:string};
export function parseAuthResume(raw:string|null,now=Date.now()):AuthResume|null{
 try{
  const value=JSON.parse(raw||'null');if(!value||typeof value.expiresAt!=='number'||value.expiresAt<=now||value.expiresAt>now+ttl||!pages.includes(value.page)||!value.draft||typeof value.draft!=='object')return null;
  const draft=value.draft,persona=value.persona||{};
  return {expiresAt:value.expiresAt,page:value.page,intent:value.intent==='join'?'join':null,activity:['같이 저녁 먹기','보드게임 한 판','동네 한 바퀴','커피와 수다'].includes(value.activity)?value.activity:undefined,draft:{nickname:text(draft.nickname,12),area:areas.includes(draft.area)?draft.area:'',workplace:text(draft.workplace,40),gender:['여성','남성'].includes(draft.gender)?draft.gender:'',vehicle:draft.vehicle===true,seats:[1,2,3].includes(draft.seats)?draft.seats:2,evidence:'',verification:'none'},persona:{name:text(persona.name,12),avatar:['grape','apricot','sage'].includes(persona.avatar)?persona.avatar:'grape',nameMode:persona.nameMode==='name'?'name':'nickname',mood:text(persona.mood,40),accessory:['wave','meal','book','walk'].includes(persona.accessory)?persona.accessory:'wave'}};
 }catch{return null}
}
export function makeAuthResume(page:Page,intent:'join'|null,draft:Profile,persona:ParticipationPersona,now=Date.now(),activity?:string):AuthResume{
 return parseAuthResume(JSON.stringify({expiresAt:now+ttl,page,intent,draft,persona,activity}),now)!;
}
