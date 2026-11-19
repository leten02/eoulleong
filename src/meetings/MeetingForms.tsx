import {useEffect,useState,type FormEvent} from 'react';
import {ArrowRight} from 'lucide-react';
import {FriendAvatar} from '../characters/FriendAvatar';
import PersonaPicker from '../characters/ParticipationPersona';
import SelectField from '../ui/SelectField';
import {emptyPersona,parseParticipationDraft,participationDraftKey,type ParticipationPersona} from '../characters/persona';
import type {CommunityEvent,CommunityUser,ReturnPlan} from '../api/community-types';
import {dateText,type Gathering} from './planning';

const returnAreas=['대전 동구','대전 중구','대전 서구','대전 유성구','대전 대덕구','옥천읍'];

export function LiveParticipation({event,user,onSubmit,busy}:{event:Gathering;user:CommunityUser;onSubmit:(persona:ParticipationPersona)=>Promise<boolean>;busy:boolean}){
 const key=participationDraftKey(user.id,event.id);
 const [persona,setPersona]=useState(()=>{
  try{const saved=parseParticipationDraft(sessionStorage.getItem(key),event.id);if(saved)return saved.persona}catch{}
  return user.lastPersona||emptyPersona();
 });
 const [editing,setEditing]=useState(false);
 const [hasSavedName]=useState(()=>Boolean(persona.name.trim()));
 useEffect(()=>{
  if(!persona.name.trim())return;
  try{sessionStorage.setItem(key,JSON.stringify({eventId:event.id,expiresAt:Date.now()+1800000,persona,activity:event.activity,choice:'self',ride:{},demo:false}))}catch{}
 },[key,event.id,event.activity,persona]);
 async function submit(e:FormEvent){
  e.preventDefault();
  if(busy||!persona.name.trim()||!await onSubmit(persona))return;
  try{sessionStorage.removeItem(key)}catch{}
 }
 return <form className="profile-form live-join-form" onSubmit={submit}>
 <p className="live-join-meeting"><strong>{event.title}</strong><span>{dateText(event.date)} · {event.start} · {event.meetingPoint}</span></p>
  {editing?<PersonaPicker value={persona} onChange={setPersona} previous={user.lastPersona||undefined}/>:<>
   <div className="live-join-identity">
    <FriendAvatar tone={persona.avatar} accessory={persona.accessory}/>
    {hasSavedName?<strong>{persona.name}</strong>:<label>모임에서 쓸 별명<input required maxLength={12} value={persona.name} onChange={e=>setPersona({...persona,name:e.target.value})}/></label>}
   </div>
   <button type="button" className="text-link" onClick={()=>setEditing(true)}>캐릭터와 이름 수정</button>
  </>}
  {event.cost&&<p>{event.cost}</p>}
  <button type="submit" disabled={busy||!persona.name.trim()} className="btn primary full">{busy?'참여 중…':'참여하고 대기실로'}<ArrowRight size={17}/></button>
 </form>;
}
export function EditReturnPlan({event,initial,busy,onSave}:{event:CommunityEvent;initial:ReturnPlan;busy:boolean;onSave:(p:ReturnPlan)=>Promise<boolean>}){
 const [value,setValue]=useState(initial);
 async function submit(e:FormEvent){e.preventDefault();await onSave(value)}
 return <form className="profile-form live-return-form" onSubmit={submit}><fieldset className="return-mode"><legend>돌아가는 방법</legend>{(['passenger','driver','self'] as const).map((mode,i)=><button key={mode} type="button" aria-pressed={value.mode===mode} onClick={()=>setValue({...value,mode,time:value.time||event.rideTimes[0],seats:mode==='driver'?(value.seats||1):0})}>{['차가 필요해요','빈자리 나눌게요','따로 갈게요'][i]}</button>)}</fieldset>{value.mode!=='self'&&<><label>돌아갈 동네<SelectField name="return-area" required value={value.area} onChange={e=>setValue({...value,area:e.target.value})}><option value="">동네를 골라 주세요</option>{returnAreas.map(a=><option key={a}>{a}</option>)}</SelectField></label><label>출발 시간<SelectField name="return-time" value={value.time||event.rideTimes[0]} onChange={e=>setValue({...value,time:e.target.value})}>{event.rideTimes.map(t=><option key={t}>{t}</option>)}</SelectField></label>{value.mode==='driver'&&<label>나눌 빈자리<SelectField name="return-seats" value={value.seats||1} onChange={e=>setValue({...value,seats:Number(e.target.value)})}>{[1,2,3].map(n=><option key={n} value={n}>{n}자리</option>)}</SelectField></label>}<label className="checkbox-row"><input type="checkbox" checked={value.sameGender} onChange={e=>setValue({...value,sameGender:e.target.checked})}/>동성끼리 함께 타고 싶어요</label>{value.sameGender&&<label>성별<SelectField required name="return-gender" value={value.gender} onChange={e=>setValue({...value,gender:e.target.value})}><option value="">선택해 주세요</option><option>여성</option><option>남성</option></SelectField></label>}</>}<p className="return-pending-note">방향·시간·조건을 바꾸면 기존 귀가 제안과 수락을 다시 확인해요.</p><button disabled={busy} className="btn primary full">{busy?'저장하고 있어요…':'귀가 방향 저장'}</button></form>;
}
