import {useEffect,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import MeetingMap from '../map/MeetingMap';
import RideRouteMap from '../map/RideRouteMap';
import {parsePublicPlace} from '../map/places';
import {communityApi} from '../api/community-api';
import {dateText} from './planning';
import type {CommunityEvent,CommunityRoom} from '../api/community-types';

// First screen of 함께 귀가: the next ride's route (or its meeting place) on a map, one tap from the details.
export default function RideLanding({mapsKey,event,onOpen}:{mapsKey:string;event:CommunityEvent;onOpen:()=>void}){
 const [plan,setPlan]=useState<CommunityRoom['me']['plan']|null>(null);
 useEffect(()=>{
  const control=new AbortController();setPlan(null);
  communityApi<CommunityRoom>('snapshot',{gatheringId:event.id},control.signal).then(room=>setPlan(room.me.plan)).catch(()=>undefined);
  return()=>control.abort();
 },[event.id]);
 const place=parsePublicPlace(event.meetingLocation),riding=!!plan&&plan.mode!=='self'&&!!plan.area;
 return <section className="ride-landing" aria-label="다음 귀가">
  <div className="ride-landing-head"><span>다음 귀가 · {dateText(event.date)} {event.end}</span><h2>{event.title}</h2></div>
  {riding?<RideRouteMap mapsKey={mapsKey} meetingPoint={event.meetingPoint} place={place} area={plan.area}/>
   :<MeetingMap mapsKey={mapsKey} name={event.meetingPoint} place={place} label="함께 출발할 장소"/>}
  <button className="btn primary full" onClick={onOpen}>{riding?'귀가 확인하기':plan?.mode==='self'?'귀가 정보 보기':'귀가 방향 등록하기'}<ArrowRight size={17}/></button>
 </section>;
}
