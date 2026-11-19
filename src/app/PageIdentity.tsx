import type {ReactNode} from 'react';
import {Car,House,MapPin} from 'lucide-react';
import MascotMotion from '../characters/MascotMotion';
import {dateText} from '../meetings/planning';
import type {CommunityEvent} from '../api/community-types';
import './page-identity.css';

// 함께 귀가: the scene is the way home itself, from the meeting point to the neighbourhood.
export function RideRoute({from,to,character}:{from:string;to:string;character?:ReactNode}){
 return <div className="ride-route" aria-hidden="true">
  <span className="ride-route-stop"><span className="ride-route-pin"><MapPin size={20}/></span><b>{from}</b></span>
  <span className="ride-route-road"><i/><span className="ride-route-car"><Car size={22}/></span><i/></span>
  <span className="ride-route-stop is-home"><span className="ride-route-pin"><House size={20}/></span><b>{to}</b></span>
  <span className="ride-route-travellers">{character||<MascotMotion action="together"/>}</span>
 </div>;
}

// 내 어울렁: a short personal header so the calendar and my gatherings come first.
export function MyEoulleongHeader({avatar,mine,children}:{avatar?:ReactNode;mine:CommunityEvent[];children?:ReactNode}){
 const now=Date.now(),next=mine.filter(e=>e.status!=='cancelled'&&Date.parse(e.endsAt)>now).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt))[0];
 return <header className="my-eoulleong-head">
  <span className="my-eoulleong-avatar" aria-hidden="true">{avatar||<MascotMotion action="wave"/>}</span>
  <div className="my-eoulleong-copy">
   <h1>내 어울렁</h1>
   <p>{next?<>다음 약속 <strong>{dateText(next.date)} {next.start}</strong> · {next.title}</>:mine.length?'지난 어울렁을 달력에서 다시 볼 수 있어요.':'아직 함께한 어울렁이 없어요.'}</p>
   {children}
  </div>
 </header>;
}
