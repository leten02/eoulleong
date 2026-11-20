import MeetingMap from '../map/MeetingMap';
import RideRouteMap,{type RouteStop} from '../map/RideRouteMap';
import {dropOrder} from '../map/drop-order';
import {canStartNavi,startNavi,kakaoMapTo} from '../map/kakao-navi';
import {rideAreaOffices} from '../map/ride-areas';
import {kakaoPlaceLink} from '../map/places';
import {CheckCircle2,Circle,ArrowRight,MapPin,Car} from 'lucide-react';
import {FriendAvatar} from '../characters/FriendAvatar';
import type {CommunityRoom,CommunityUser} from '../api/community-types';
export default function CommunityReturns({room,user,mapsKey,busy,onVerify,onEdit,onPropose,onRespond,onRide,onEditDrop}:{mapsKey:string;onEditDrop:()=>void;room:CommunityRoom;user:CommunityUser;busy:boolean;onVerify:()=>void;onEdit:()=>void;onPropose:(id:string)=>void;onRespond:(id:string,decision:'accept'|'decline'|'cancel')=>void;onRide:(id:string,step:'depart'|'arrive')=>void}){
 const plan=room.me.plan;
 const neighbors=room.neighbors.filter(peer=>!room.proposals.some(proposal=>proposal.peer.id===peer.id));
 return <section className="live-returns"><div className="section-title"><h2>같이 돌아가는 길</h2><button className="text-link" onClick={onEdit}>귀가 방향 수정</button></div>
 {plan.mode==='self'||!plan.area?<MeetingMap mapsKey={mapsKey} name={room.event.meetingPoint} place={room.event.meetingLocation} label="함께 출발할 장소"/>:<RideRouteSection mapsKey={mapsKey} room={room} user={user} onEditDrop={onEditDrop}/>}{plan.mode==='self'?<div className="live-return-self"><p>이번에는 따로 돌아가요.</p><button className="btn outlined" onClick={onEdit}>귀가 방향 등록하기</button></div>:<>
 <div className="live-return-route"><Car size={20}/><strong>{plan.area}</strong><span>{plan.time} 출발</span></div>
 {user.verification!=='verified'&&<div className="live-verification"><strong>{user.verification==='pending'?'운영자가 확인하고 있어요.':user.verification==='rejected'?'확인 내용을 보완해 주세요.':'함께 귀가 전, 운영자 확인이 필요해요.'}</strong><p>{user.verification==='pending'?'확인이 끝나면 같은 방향의 이웃에게 제안할 수 있어요.':'모임 참여와 대화는 계속할 수 있어요.'}</p>{user.verificationNote&&<p>{user.verificationNote}</p>}{user.verification!=='pending'&&<button className="btn outlined" onClick={onVerify}>{user.verification==='rejected'?'확인 내용 보완':'운영자 확인 요청'}</button>}</div>}
 {room.proposals.map(proposal=><article className={`live-proposal ${proposal.status}`} key={proposal.id}>
 {proposal.status==='accepted'&&<div className="live-return-pair" aria-hidden="true"><FriendAvatar tone={room.me.persona.avatar} accessory={room.me.persona.accessory}/><FriendAvatar tone={proposal.peer.avatar} accessory={proposal.peer.accessory}/></div>}<div className="live-proposal-person">{proposal.status!=='accepted'&&<FriendAvatar tone={proposal.peer.avatar} accessory={proposal.peer.accessory}/>}<div><span>{proposal.status==='accepted'?'오늘 함께 집에 갈 사람':'함께 귀가 제안'}</span><h3>{proposal.peer.name}</h3></div></div>
 <div className="live-proposal-checks"><span>{proposal.myAccepted?<CheckCircle2 size={16}/>:<Circle size={16}/>}내 확인 {proposal.myAccepted?'완료':'대기'}</span><span>{proposal.peerAccepted?<CheckCircle2 size={16}/>:<Circle size={16}/>}상대 확인 {proposal.peerAccepted?'완료':'대기'}</span></div>
 {proposal.status==='accepted'?<div className="live-confirmed-route"><strong>{proposal.time} · {room.event.meetingPoint}</strong><span><MapPin size={16}/>{proposal.area} 방향</span><small>현장에서 서로의 별명과 캐릭터를 확인하고 출발해요.</small><RideProgress proposal={proposal} busy={busy} onRide={step=>onRide(proposal.id,step)}/><a className="text-link" href={kakaoPlaceLink(room.event.meetingPoint,room.event.meetingLocation)} target="_blank" rel="noopener noreferrer">카카오맵에서 만날 장소 보기<ArrowRight size={15}/></a></div>:<><p className="live-proposal-guidance">{proposal.myAccepted?'상대가 확인하면 함께 갈 사람이 정해져요.':'모임에서 서로 만난 뒤, 함께 갈지 확인해 주세요.'}</p><button className="btn primary full" disabled={busy||proposal.myAccepted||user.verification!=='verified'} onClick={()=>onRespond(proposal.id,'accept')}>{proposal.myAccepted?'상대의 확인을 기다리고 있어요':'이 이웃과 함께 갈게요'}</button></>}
 {!proposal.arrivedAt&&<button className="text-link live-proposal-cancel" disabled={busy} onClick={()=>onRespond(proposal.id,proposal.status==='accepted'||proposal.myAccepted?'cancel':'decline')}>{proposal.status==='accepted'?'귀가 연결 취소':proposal.myAccepted?'보낸 제안 취소':'이번 제안 거절'}</button>}
 </article>)}
 {(neighbors.length>0||!room.proposals.length)&&<h3 className="live-neighbors-title">같은 방향의 이웃</h3>}{neighbors.length?neighbors.map(peer=><div className="live-neighbor" key={peer.id}><FriendAvatar tone={peer.avatar} accessory={peer.accessory}/><div><strong>{peer.name}</strong><small>{peer.mode==='driver'?`빈자리 ${peer.availableSeats}개`: '차가 필요해요'} · {peer.time}</small><span>{peer.verified?'운영자 확인 완료':'운영자 확인 대기'}</span></div><button className="text-link" disabled={busy||user.verification!=='verified'||!peer.verified} onClick={()=>onPropose(peer.id)}>함께 귀가 제안<ArrowRight size={14}/></button></div>):!room.proposals.length?<div className="live-neighbor-wait"><p className="live-neighbors-empty">{room.proposals.length?'귀가 제안에서 서로의 확인 상태를 볼 수 있어요.':'아직 같은 방향의 이웃이 없어요.'}</p></div>:null}
 </>}
 </section>;
}

// Accepted ride → 출발 → 도착. The passenger confirms arrival; then Eoulleong gives the driver grape points.
function RideProgress({proposal,busy,onRide}:{proposal:CommunityRoom['proposals'][number];busy:boolean;onRide:(step:'depart'|'arrive')=>void}){
 const driver=proposal.myRole==='driver';
 const steps=[{label:'함께 가기로 했어요',done:true},{label:'출발했어요',done:!!proposal.departedAt},{label:'잘 도착했어요',done:!!proposal.arrivedAt}];
 return <div className="ride-progress">
  <ol aria-label="귀가 진행">{steps.map(step=><li key={step.label} className={step.done?'is-done':''}>{step.done?<CheckCircle2 size={16}/>:<Circle size={16}/>}{step.label}</li>)}</ol>
  {!proposal.departedAt?<button className="btn primary full" disabled={busy} onClick={()=>onRide('depart')}>출발했어요</button>
  :!proposal.arrivedAt?(driver?<p className="ride-progress-note">함께 탄 이웃이 도착을 확인하면 어울렁이 포도송이를 드려요.</p>:<button className="btn primary full" disabled={busy} onClick={()=>onRide('arrive')}>잘 도착했어요</button>)
  :<p className="ride-progress-note is-done">{driver?(proposal.grapes?`도착 확인 완료 · 포도송이 ${proposal.grapes}송이를 받았어요`:'도착 확인 완료 · 오늘 받을 수 있는 포도송이를 모두 받았어요'):proposal.grapes?'도착을 확인했어요. 운전한 이웃에게 어울렁이 포도송이를 드렸어요.':'도착을 확인했어요. 함께 와 줘서 고마워요.'}</p>}
 </div>;
}

// Riders see only their own way: meeting place → their drop point (or the neighbourhood office).
// Drivers see each matched passenger's drop pin (no address text) in drop order, plus Kakao Navi / Kakao Map hand-off.
function RideRouteSection({mapsKey,room,user,onEditDrop}:{mapsKey:string;room:CommunityRoom;user:CommunityUser;onEditDrop:()=>void}){
 const plan=room.me.plan,place=room.event.meetingLocation,mine=user.dropPoint;
 const office=rideAreaOffices[plan.area];
 const destination:RouteStop|null=mine?{lat:mine.lat,lng:mine.lng,label:'내 도착 · '+mine.name}:office?{...office,label:plan.area}:null;
 if(plan.mode==='passenger')return <>
  <RideRouteMap mapsKey={mapsKey} meetingPoint={room.event.meetingPoint} place={place} area={plan.area} to={mine?{lat:mine.lat,lng:mine.lng,label:'내릴 곳 · '+mine.name}:null} note={mine?'저장한 내릴 곳 기준 · 다른 동승자의 위치는 보이지 않아요':undefined}/>
  <DropPrompt saved={!!mine} onEdit={onEditDrop} text={mine?'운전자에게는 지도 핀으로만 보이고, 도착하면 사라져요.':'내릴 곳을 저장하면 운전자가 그곳까지 바로 안내받아요.'}/>
 </>;
 const riders=room.proposals.filter(p=>p.status==='accepted'&&p.peerDrop&&!p.arrivedAt);
 const stops=place?dropOrder(place,riders.map(p=>({lat:p.peerDrop!.lat,lng:p.peerDrop!.lng,label:p.peer.name+' 님 내릴 곳'}))):[];
 return <>
  <RideRouteMap mapsKey={mapsKey} meetingPoint={room.event.meetingPoint} place={place} area={plan.area} to={stops.length||mine?destination:null} stops={stops} note={stops.length?'가까운 순서로 내려 주는 경로예요 · 동승자 주소는 표시하지 않아요':undefined}/>
  {stops.length>0&&destination&&<div className="ride-navi">
   {canStartNavi()&&<button type="button" className="btn primary full" onClick={()=>void startNavi(mapsKey,destination,stops).catch(()=>undefined)}>카카오내비로 안내 시작</button>}
   <ol>{[...stops,destination].map((s,i)=><li key={i}><a className="text-link" href={kakaoMapTo(s)} target="_blank" rel="noopener noreferrer">{i<stops.length?`${i+1}. ${s.label}`:`도착 · ${s.label}`} 카카오맵 길찾기 ↗</a></li>)}</ol>
  </div>}
  <DropPrompt saved={!!mine} onEdit={onEditDrop} text={mine?'내 도착지는 저장한 내릴 곳으로 안내해요.':'내 집 근처를 저장하면 마지막 도착지까지 한 번에 안내받아요.'}/>
 </>;
}
function DropPrompt({saved,text,onEdit}:{saved:boolean;text:string;onEdit:()=>void}){
 return <div className="drop-prompt"><p>{text}</p><button type="button" className="text-link" onClick={onEdit}>{saved?'내릴 곳 바꾸기':'내릴 곳 저장하기'}</button></div>;
}
