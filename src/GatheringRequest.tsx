import {useState} from 'react';
import {ArrowRight,CalendarDays,Check} from 'lucide-react';
import type {GatheringRequest as Request} from './planning';
import {dateText,planningSlots,planningActivities} from './planning';
import Modal from './Modal';
import SelectField from './SelectField';
export default function GatheringRequest({request,wishes,onSave}:{request?:Request;wishes:string[];onSave:(r:Request|undefined)=>void}){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState<Request>({slots:[],activities:[],ride:'self',destination:'',consent:false}),[error,setError]=useState(''),[notice,setNotice]=useState('');
 function edit(){setDraft(request||{slots:[],activities:wishes.filter(a=>planningActivities.includes(a)),ride:'self',destination:'',consent:false});setError('');setOpen(true)}
 function toggle(key:'slots'|'activities',value:string){setDraft(d=>({...d,[key]:d[key].includes(value)?d[key].filter(x=>x!==value):[...d[key],value]}))}
 return <section className="planning-request"><button className="request-entry" onClick={edit}><CalendarDays size={23}/><span><strong>{request?.consent?'내가 남긴 다음 약속':'다음엔 언제 어울렁 할까요?'}</strong><small>{request?.consent?`${request.slots.length}개 시간 · ${request.activities.join(', ')}`:'가능한 날과 하고 싶은 활동 남기기'}</small></span><ArrowRight size={18}/></button>{request?.consent&&<p className="request-stage"><Check size={14}/>희망 접수 · 참여 신청 전</p>}<p role="status" className="planning-feedback">{notice}</p>
 {open&&<Modal title="다음 어울렁 희망 남기기" onClose={()=>setOpen(false)}><form className="profile-form request-form" onSubmit={e=>{e.preventDefault();if(!draft.slots.length||!draft.activities.length){setError('가능한 시간과 활동을 하나 이상 골라주세요.');return}if(!draft.consent){setError('운영 준비에 사용하는 데 동의해 주세요.');return}if(draft.ride!=='self'&&!draft.destination){setError('귀가 방향을 선택해 주세요.');return}onSave(draft);setOpen(false);setNotice('희망을 남겼어요. 일정이 준비되면 홈과 앱 알림에서 확인하세요.')}}>
 <p className="planning-caption">다음 모임 희망 · 참여 신청과 별도</p>
 <fieldset className="planning-picks"><legend>가능한 시간 <small>여러 개 선택</small></legend>{planningSlots.map(slot=>{const [date,time]=slot.split('|');return <label key={slot}><input type="checkbox" checked={draft.slots.includes(slot)} onChange={()=>toggle('slots',slot)}/><span>{dateText(date)}<small>{time}</small></span></label>})}</fieldset>
 <fieldset className="planning-picks"><legend>하고 싶은 활동</legend><div className="interest-picks">{planningActivities.map(a=><button type="button" aria-pressed={draft.activities.includes(a)} className={draft.activities.includes(a)?'selected':''} key={a} onClick={()=>toggle('activities',a)}>{a}{draft.activities.includes(a)&&<Check size={14}/>}</button>)}</div></fieldset>
 <label>돌아가는 방법<SelectField name="wish-ride" value={draft.ride} onChange={e=>setDraft({...draft,ride:e.target.value as Request['ride']})}><option value="self">직접 준비할게요</option><option value="needed">차가 필요해요</option><option value="share">빈자리를 나눌 수 있어요</option></SelectField></label>
 {draft.ride!=='self'&&<label>귀가 방향<SelectField name="wish-destination" value={draft.destination} onChange={e=>setDraft({...draft,destination:e.target.value})}><option value="">동네를 선택해 주세요</option>{['대전 동구','대전 중구','대전 서구','대전 유성구','대전 대덕구','옥천읍'].map(a=><option key={a}>{a}</option>)}</SelectField></label>}
 <label className="checkbox-row"><input type="checkbox" checked={draft.consent} onChange={e=>setDraft({...draft,consent:e.target.checked})}/><span>시간·활동·귀가 방향을 운영 준비에 사용하기</span></label><small className="planning-caption">이 브라우저에만 저장 · 비공개</small>
 {error&&<p className="form-error" role="alert">{error}</p>}<button type="submit" className="btn primary full">희망 남기기<ArrowRight size={16}/></button>{request&&<button type="button" className="text-link muted" onClick={()=>{onSave(undefined);setOpen(false);setNotice('희망과 운영 활용 동의를 철회했어요. 기존 참여 신청은 유지돼요.')}}>희망 철회하기</button>}
 </form></Modal>}
 </section>;
}
