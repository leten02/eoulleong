import {useEffect,useState,type ReactNode} from 'react';
import {ArrowRight,MessageCircle,Plus,Search,X} from 'lucide-react';
import PageScene from './PageScene';
import type {CommunityEvent} from './community-types';
import {matchesHomeSearch} from './home-state';
import './community-hub.css';

type Props={events:CommunityEvent[];mine:CommunityEvent[];ready:boolean;loggedIn:boolean;onCreate:()=>void;onLogin:()=>void;onRoom:(event:CommunityEvent)=>void;renderEvent:(event:CommunityEvent)=>ReactNode};
export default function CommunityHub({events,mine,ready,loggedIn,onCreate,onLogin,onRoom,renderEvent}:Props){
 const [tab,setTab]=useState<'discover'|'rooms'>(()=>{try{return sessionStorage.getItem('eoulleong-community-view')==='rooms'?'rooms':'discover'}catch{return 'discover'}});
 useEffect(()=>{try{sessionStorage.setItem('eoulleong-community-view',tab)}catch{}},[tab]);
 const [query,setQuery]=useState('');
 const meetings=events.filter(event=>!event.order&&matchesHomeSearch(query,[event.title,event.description,event.activity,event.meetingPoint]));
 return <div className="community-hub"><PageScene compact title="커뮤니티" speech="같이 어울렁?"/>
  <div className="community-hub-heading"><h1>같이 할 사람, 여기서</h1><button className="btn primary" onClick={onCreate}><Plus size={17}/>약속 만들기</button></div>
  <div className="community-hub-tabs" aria-label="커뮤니티 보기"><button aria-pressed={tab==='discover'} onClick={()=>setTab('discover')}>약속 찾기</button><button aria-pressed={tab==='rooms'} onClick={()=>setTab('rooms')}>내 대기실{loggedIn&&mine.length>0&&<span>{mine.length}</span>}</button></div>
  {tab==='discover'?<><label className="home-search community-hub-search"><Search size={20}/><span className="sr-only">커뮤니티 약속 검색</span><input type="search" placeholder="같이 하고 싶은 일을 찾아요" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="검색 지우기" onClick={()=>setQuery('')}><X size={17}/></button>}</label>{!ready?<p role="status">약속을 불러오고 있어요…</p>:meetings.length?<div className="live-event-grid">{meetings.map(renderEvent)}</div>:<section className="community-hub-empty"><MessageCircle size={28}/><h2>{query?'찾는 약속이 아직 없어요':'첫 약속을 만들어 볼까요?'}</h2><button className="text-link" onClick={onCreate}>같이 할 사람 모으기<ArrowRight size={17}/></button></section>}</>:
   !ready?<p role="status">대기실을 불러오고 있어요…</p>:!loggedIn?<section className="community-hub-empty"><MessageCircle size={28}/><h2>함께하는 대화를 이어가요</h2><p>참여한 주문과 약속의 대기실을 모아볼 수 있어요.</p><button className="btn primary" onClick={onLogin}>카카오로 연결하기<ArrowRight size={17}/></button></section>:
   mine.length?<div className="community-room-list">{mine.map(event=><button key={event.id} className="community-room-entry" onClick={()=>onRoom(event)}><MessageCircle size={22}/><span><small>{event.order?'함께 주문':'함께하는 약속'}</small><strong>{event.title}</strong><span>{event.date.slice(5).replace('-','.')} · {event.meetingPoint}</span></span><ArrowRight size={19}/></button>)}</div>:
   <section className="community-hub-empty"><MessageCircle size={28}/><h2>아직 참여한 대기실이 없어요</h2><button className="text-link" onClick={()=>setTab('discover')}>함께할 약속 찾기<ArrowRight size={17}/></button></section>}
 </div>;
}
