import {useMemo,useState} from 'react';
import {MapPin,Users} from 'lucide-react';
import {GrapeArt} from '../ui/Illustrations';
import {gatheringImage} from '../meetings/planning';
import {orderTemplate} from '../orders/shared-orders';
import type {CommunityEvent} from '../api/community-types';

const kst=(ms:number)=>new Date(ms+9*3600000).toISOString().slice(0,10);
const weekday=(date:string)=>new Intl.DateTimeFormat('ko-KR',{weekday:'short',timeZone:'Asia/Seoul'}).format(new Date(date+'T12:00:00+09:00'));
const time=(event:CommunityEvent)=>event.start;

// Home in the shape of a neighbourhood schedule: a week strip, then meetups and group orders for that day in one list.
export default function HomeSchedule({events,joinedIds,onOpen,onMeet}:{events:CommunityEvent[];joinedIds:string[];onOpen:(event:CommunityEvent)=>void;onMeet:()=>void}){
 const today=kst(Date.now());
 const days=useMemo(()=>Array.from({length:7},(_,i)=>kst(Date.now()+i*86400000)),[today]);
 const upcoming=events.filter(e=>Date.parse(e.endsAt)>Date.now());
 const tbd=upcoming.filter(e=>e.order?.scheduleTbd);
 const dated=upcoming.filter(e=>!e.order?.scheduleTbd);
 const [day,setDay]=useState<'week'|'tbd'|string>('week');
 const [kind,setKind]=useState<'all'|'meet'|'order'>('all');
 const base=day==='week'?[...dated.filter(e=>e.date<=days[6]),...tbd]:day==='tbd'?tbd:dated.filter(e=>e.date===day);
 const list=base.filter(e=>kind==='all'||(kind==='order')===!!e.order).sort((a,b)=>Number(!!a.order?.scheduleTbd)-Number(!!b.order?.scheduleTbd)||Date.parse(a.startsAt)-Date.parse(b.startsAt));
 const count=(d:string)=>dated.filter(e=>e.date===d).length;
 return <section className="home-schedule" aria-labelledby="home-schedule-title">
  <h2 id="home-schedule-title" className="sr-only">동네 일정</h2>
  <div className="schedule-days" role="tablist" aria-label="날짜">
   <button role="tab" aria-selected={day==='week'} onClick={()=>setDay('week')}><small>이번 주</small><strong>전체</strong></button>
   {days.map((d,i)=><button key={d} role="tab" aria-selected={day===d} onClick={()=>setDay(d)}><small>{i===0?'오늘':weekday(d)}</small><strong>{Number(d.slice(8))}</strong>{count(d)>0&&<i aria-label={`${count(d)}개`}/>}</button>)}
   {tbd.length>0&&<button role="tab" aria-selected={day==='tbd'} onClick={()=>setDay('tbd')}><small>모이면</small><strong>미정</strong><i/></button>}
  </div>
  <div className="schedule-kinds" aria-label="종류">{([['all','전체'],['meet','모임'],['order','함께 주문']] as const).map(([k,label])=><button key={k} aria-pressed={kind===k} onClick={()=>setKind(k)}>{label}</button>)}</div>
  {list.length?<ul className="schedule-list">{list.map(event=>{
   const joined=joinedIds.includes(event.id),o=event.order;
   const left=o?Math.max(0,o.maximum-o.quantity):Math.max(0,event.capacity-event.count);
   return <li key={event.id}><button type="button" onClick={()=>onOpen(event)}>
    <span className="schedule-text">
     <small className={o?'is-order':'is-meet'}>{o?`함께 주문 · ${orderTemplate(o.kind).label}`:`모임 · ${event.activity}`}{joined&&<b>참여 중</b>}</small>
     <strong>{event.title}</strong>
     <span className="schedule-meta">{o?.scheduleTbd?'날짜는 모이면 정해요':`${event.date===today?'오늘':weekday(event.date)} ${time(event)}`}<span aria-hidden="true">·</span><MapPin size={13}/>{event.meetingPoint}</span>
     <span className="schedule-count"><Users size={13}/>{o?`${o.quantity}/${o.maximum}${o.unit}`:`${event.count}/${event.capacity}명`}{left>0&&left<=3&&<em>{left}{o?o.unit:'자리'} 남음</em>}</span>
    </span>
    <img src={o?orderTemplate(o.kind).image:gatheringImage(event)} alt=""/>
   </button></li>})}</ul>
  :<div className="schedule-empty"><GrapeArt size={52}/><p>{day==='week'?'이번 주는 아직 비어 있어요':'이 날은 아직 비어 있어요'}</p><button className="btn primary" onClick={onMeet}>첫 모임 열기</button></div>}
 </section>;
}
