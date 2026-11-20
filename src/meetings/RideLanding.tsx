import {useEffect,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import RideRouteMap from '../map/RideRouteMap';
import {parsePublicPlace} from '../map/places';
import {communityApi} from '../api/community-api';
import {dateText} from './planning';
import type {CommunityEvent,CommunityRoom,DropPoint} from '../api/community-types';

// First screen of 함께 귀가: always the way home — meeting place → my saved drop point
// (or my neighbourhood until one is saved). For someone without a gathering, the nearest one is a preview.
export default function RideLanding({mapsKey,event,dropPoint,joined,onOpen,onEditDrop}:{mapsKey:string;event:CommunityEvent;dropPoint?:DropPoint|null;joined:boolean;onOpen:()=>void;onEditDrop:()=>void}){
 const [plan,setPlan]=useState<CommunityRoom['me']['plan']|null>(null);
 useEffect(()=>{
  if(!joined){setPlan(null);return}
  const control=new AbortController();setPlan(null);
  communityApi<CommunityRoom>('snapshot',{gatheringId:event.id},control.signal).then(room=>setPlan(room.me.plan)).catch(()=>undefined);
  return()=>control.abort();
 },[event.id,joined]);
 const place=parsePublicPlace(event.meetingLocation);
 const area=!dropPoint&&plan&&plan.mode!=='self'&&plan.area?plan.area:undefined;
 return <section className="ride-landing" aria-label={joined?'다음 귀가':'모임에서 집까지'}>
  <div className="ride-landing-head"><span>{joined?`다음 귀가 · ${dateText(event.date)} ${event.end}`:`가까운 모임 · ${dateText(event.date)} ${event.start}`}</span><h2>{event.title}</h2></div>
  <RideRouteMap mapsKey={mapsKey} meetingPoint={event.meetingPoint} place={place} area={area} to={dropPoint?{lat:dropPoint.lat,lng:dropPoint.lng,label:'집 · '+dropPoint.name}:null} note={dropPoint?'저장한 집(내릴 곳) 기준 · 나만 볼 수 있어요':undefined}/>
  {!dropPoint&&<div className="drop-prompt"><p>집(내릴 곳)을 저장하면 모임 장소에서 집까지 경로가 보여요.</p><button type="button" className="text-link" onClick={onEditDrop}>집 저장하기</button></div>}
  <button className="btn primary full" onClick={onOpen}>{joined?'귀가 확인하기':'이 모임 보기'}<ArrowRight size={17}/></button>
 </section>;
}
