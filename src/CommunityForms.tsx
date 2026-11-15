import {useState,useEffect,useLayoutEffect,useRef,type FormEvent} from 'react';
import {ArrowRight,ChevronLeft} from 'lucide-react';
import ParticipationForm,{returnAreas,type ReturnChoice} from './ParticipationForm';
import {MeetingPlacePicker} from './MeetingMap';
import {parsePublicPlace,type PublicPlace} from './places';
import SelectField from './SelectField';
import {emptyPersona,parseParticipationDraft,participationDraftKey,type ParticipationPersona} from './persona';
import type {CommunityEvent,CommunityUser,ReturnPlan} from './community-types';
import type {Gathering} from './planning';
import type {Ride} from './data';
import {ideaSchedule,type ActivityIdea} from './activity-ideas';
const today=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
export function LiveParticipation({event,user,onSubmit,busy,submitLabel}:{event:Gathering;user:CommunityUser;onSubmit:(persona:ParticipationPersona,plan:ReturnPlan)=>Promise<boolean>;busy:boolean;submitLabel?:string}){
 const key=participationDraftKey(user.id,event.id);
 const [saved]=useState(()=>{try{return parseParticipationDraft(sessionStorage.getItem(key),event.id)}catch{return null}});
 const [persona,setPersona]=useState<ParticipationPersona>(saved?.persona||emptyPersona()),[choice,setChoice]=useState<ReturnChoice>(saved?.choice||'');
 const [ride,setRide]=useState<Omit<Ride,'driverId'>>((saved?.ride?{...saved.ride,time:event.rideTimes.includes(saved.ride.time)?saved.ride.time:event.rideTimes[0]}:null)||{mode:'passenger',destination:'',time:event.rideTimes[0],sameGender:false,seats:2}),[gender,setGender]=useState(saved?.gender||'');
 useEffect(()=>{try{if(!persona.name.trim()){sessionStorage.removeItem(key);return}sessionStorage.setItem(key,JSON.stringify({eventId:event.id,expiresAt:Date.now()+1800000,persona,activity:event.activity,choice,ride,gender,demo:false}))}catch{}},[key,event.id,event.activity,persona,choice,ride,gender]);
 async function submit(e:FormEvent){e.preventDefault();if(!choice||busy)return;const plan:ReturnPlan=choice==='self'?{mode:'self',area:'',time:'',gender:'',sameGender:false,seats:0}:{mode:choice,area:ride.destination,time:ride.time,gender,sameGender:ride.sameGender,seats:choice==='driver'?ride.seats:0};if(!await onSubmit(persona,plan))return false;try{sessionStorage.removeItem(key)}catch{}return true}
 return <ParticipationForm persona={persona} onPersona={setPersona} previous={user.lastPersona||undefined} event={event} activity={event.activity} onActivity={()=>{}} choice={choice} onChoice={setChoice} ride={ride} onRide={setRide} gender={gender} onGender={setGender} onSubmit={submit} busy={busy} submitLabel={submitLabel}/>;
}
export function CreateCommunityEvent({user,busy,onSubmit,recommendation,mapsKey}:{mapsKey:string;recommendation?:ActivityIdea|null;user:CommunityUser;busy:boolean;onSubmit:(event:Record<string,unknown>,persona:ParticipationPersona,plan:ReturnPlan,clientId:string)=>Promise<boolean>}){
 const key='eoulleong-live-create:'+user.id+(recommendation?':idea:'+recommendation.id:'');
 const [draft,setDraft]=useState(()=>{
  const initial={title:recommendation?.title||'',description:recommendation?.description||'',...ideaSchedule(recommendation?.duration||120),meetingPoint:'',meetingLocation:null as PublicPlace|null,capacity:recommendation?.capacity||8,cost:recommendation?.cost||'식사·음료 각자 부담',activity:String(recommendation?.activity||'같이 저녁 먹기')};
  try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved?.expiresAt>Date.now()&&saved.expiresAt<Date.now()+1800001&&saved.draft&&typeof saved.draft==='object')for(const k of Object.keys(initial) as (keyof typeof initial)[])if(typeof saved.draft[k]===typeof initial[k])(initial as Record<string,unknown>)[k]=saved.draft[k]}catch{}initial.meetingLocation=parsePublicPlace(initial.meetingLocation);if(initial.meetingLocation?.name!==initial.meetingPoint)initial.meetingLocation=null;return initial;
 });
 const [step,setStep]=useState<'details'|'participation'>('details'),[error,setError]=useState('');
 useLayoutEffect(()=>{if(step!=='participation')return;const form=document.querySelector<HTMLElement>('dialog[open] .participation-form');form?.closest('.modal-scroll')?.scrollTo({top:0,behavior:'instant'});form?.querySelector<HTMLElement>('[aria-current=step]')?.focus({preventScroll:true})},[step]);
 const clientId=useRef<string>((()=>{try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved?.expiresAt>Date.now()&&/^[a-f0-9-]{36}$/i.test(saved.clientId||''))return saved.clientId}catch{}return crypto.randomUUID()})());
 useEffect(()=>{try{sessionStorage.setItem(key,JSON.stringify({expiresAt:Date.now()+1800000,draft,clientId:clientId.current}))}catch{}},[draft,key]);
 const preview:Gathering={id:'new-event-'+user.id+(recommendation?'-'+recommendation.id:''),date:draft.date,start:draft.start,end:draft.end,rideTimes:[draft.returnTime],title:draft.title,meetingPoint:draft.meetingPoint,meetingLocation:draft.meetingLocation,capacity:draft.capacity,cost:draft.cost,activity:draft.activity,source:'member'};
 function next(e:FormEvent){e.preventDefault();if(Date.parse(`${draft.date}T${draft.start}:00+09:00`)<Date.now()){setError('모임 시작 시간을 현재 이후로 골라 주세요.');return}if(draft.end<=draft.start||draft.returnTime<draft.start){setError('종료·귀가 시간은 시작 시간 이후로 골라 주세요.');return}setError('');setStep('participation')}
 async function publish(persona:ParticipationPersona,plan:ReturnPlan){const success=await onSubmit({title:draft.title,description:draft.description,activity:draft.activity,startsAt:`${draft.date}T${draft.start}:00+09:00`,endsAt:`${draft.date}T${draft.end}:00+09:00`,meetingPoint:draft.meetingPoint,meetingLocation:draft.meetingLocation,capacity:draft.capacity,cost:draft.cost,rideTimes:[draft.returnTime]},persona,plan,clientId.current);if(!success)return false;try{sessionStorage.removeItem(key);sessionStorage.removeItem(participationDraftKey(user.id,preview.id))}catch{}return true}
 if(step==='participation')return <><button className="text-link live-form-back" disabled={busy} onClick={()=>setStep('details')}><ChevronLeft size={16}/>모임 정보 수정</button><LiveParticipation event={preview} user={user} busy={busy} onSubmit={publish} submitLabel="어울렁 만들고 대기실로"/></>;
 return <form className="profile-form live-create-form" onSubmit={next}>
  {recommendation&&<p className="idea-prefill-note">‘{recommendation.activity}’로 시작해요. 날짜와 장소는 편하게 바꿔 주세요.</p>}
  <label>모임 이름<input name="event-title" maxLength={80} minLength={2} required value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder="예: 퇴근하고 옥천에서 밥 한 끼"/></label>
  <label>함께할 활동<SelectField name="event-activity" value={draft.activity} onChange={e=>setDraft({...draft,activity:e.target.value})}>{['같이 저녁 먹기','보드게임 한 판','동네 한 바퀴','커피와 수다'].map(a=><option key={a}>{a}</option>)}</SelectField></label>
  <label>날짜<input name="event-date" type="date" required min={today()} value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label>
  <div className="live-form-columns"><label>시작<input name="event-start" type="time" required value={draft.start} onChange={e=>setDraft({...draft,start:e.target.value})}/></label><label>마무리<input name="event-end" type="time" required value={draft.end} onChange={e=>setDraft({...draft,end:e.target.value})}/></label></div>
  <label>만날 장소<input name="event-place" required minLength={2} maxLength={160} value={draft.meetingPoint} onChange={e=>setDraft({...draft,meetingPoint:e.target.value,meetingLocation:null})} placeholder="예: 옥천역 1번 출구"/><small>함께 찾을 수 있는 공개된 장소를 적어 주세요.</small></label>
  <MeetingPlacePicker mapsKey={mapsKey} value={draft.meetingLocation} onChange={place=>setDraft({...draft,meetingPoint:place.name,meetingLocation:place})}/>
  <div className="live-form-columns"><label>정원<input name="event-capacity" type="number" required min={2} max={30} value={draft.capacity} onChange={e=>setDraft({...draft,capacity:Number(e.target.value)})}/></label><label>귀가 출발<input name="event-return-time" type="time" required value={draft.returnTime} onChange={e=>setDraft({...draft,returnTime:e.target.value})}/></label></div>
  <label>비용 안내<input name="event-cost" required maxLength={120} value={draft.cost} onChange={e=>setDraft({...draft,cost:e.target.value})}/></label>
  <label>모임 소개 <span className="optional">선택</span><textarea name="event-description" rows={3} maxLength={1000} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
  {error&&<p className="form-error" role="alert">{error}</p>}<button type="submit" className="btn primary full">다음 · 오늘의 나와 귀가 방향<ArrowRight size={17}/></button>
 </form>;
}
export function EditReturnPlan({event,initial,busy,onSave}:{event:CommunityEvent;initial:ReturnPlan;busy:boolean;onSave:(p:ReturnPlan)=>Promise<boolean>}){
 const [value,setValue]=useState(initial);
 async function submit(e:FormEvent){e.preventDefault();await onSave(value)}
 return <form className="profile-form live-return-form" onSubmit={submit}><fieldset className="return-mode"><legend>돌아가는 방법</legend>{(['passenger','driver','self'] as const).map((mode,i)=><button key={mode} type="button" aria-pressed={value.mode===mode} onClick={()=>setValue({...value,mode,time:value.time||event.rideTimes[0],seats:mode==='driver'?(value.seats||1):0})}>{['차가 필요해요','빈자리 나눌게요','따로 갈게요'][i]}</button>)}</fieldset>{value.mode!=='self'&&<><label>돌아갈 동네<SelectField name="return-area" required value={value.area} onChange={e=>setValue({...value,area:e.target.value})}><option value="">동네를 골라 주세요</option>{returnAreas.map(a=><option key={a}>{a}</option>)}</SelectField></label><label>출발 시간<SelectField name="return-time" value={value.time||event.rideTimes[0]} onChange={e=>setValue({...value,time:e.target.value})}>{event.rideTimes.map(t=><option key={t}>{t}</option>)}</SelectField></label>{value.mode==='driver'&&<label>나눌 빈자리<SelectField name="return-seats" value={value.seats||1} onChange={e=>setValue({...value,seats:Number(e.target.value)})}>{[1,2,3].map(n=><option key={n} value={n}>{n}자리</option>)}</SelectField></label>}<label className="checkbox-row"><input type="checkbox" checked={value.sameGender} onChange={e=>setValue({...value,sameGender:e.target.checked})}/>동성끼리 함께 타고 싶어요</label>{value.sameGender&&<label>성별<SelectField required name="return-gender" value={value.gender} onChange={e=>setValue({...value,gender:e.target.value})}><option value="">선택해 주세요</option><option>여성</option><option>남성</option></SelectField></label>}</>}<p className="return-pending-note">방향·시간·조건을 바꾸면 기존 귀가 제안과 수락을 다시 확인해요.</p><button disabled={busy} className="btn primary full">{busy?'저장하고 있어요…':'귀가 방향 저장'}</button></form>;
}
