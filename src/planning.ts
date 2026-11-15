import type {PublicPlace} from './places';
import type {State} from './data';
export type Gathering={id:string;date:string;start:string;end:string;rideTimes:string[];title:string;meetingPoint:string;meetingLocation?:PublicPlace|null;activity:string;capacity:number;cost:string;source:'example'|'operator'|'member'};
export type GatheringRequest={slots:string[];activities:string[];ride:'needed'|'share'|'self';destination:string;consent:boolean};
export type Venue={id:string;name:string;capacity:number;cost:number;slots:string[];activities:string[]};
export type Proposal={signature:string;event:Gathering;venueId:string;interestCount:number;reasons:string[];rideNote:string};
export type Review={place:boolean;cost:boolean;ride:boolean};
export const planningActivities=['밥 한 끼','보드게임','산책','커피'];
export const planningSlots=['2026-11-18|18:30','2026-11-25|18:30','2026-11-25|19:00','2026-11-27|18:30'];
export const defaultGathering:Gathering={id:'example-1118',date:'2026-11-18',start:'18:30',end:'20:30',rideTimes:['20:50','21:10'],title:'밥 한 끼로 시작하는 어울렁',meetingPoint:'옥천 청년센터 앞',activity:'같이 저녁 먹기',capacity:12,cost:'참가비 없음 · 식사·음료 각자 부담',source:'example'};
export const defaultVenues:Venue[]=[
 {id:'center',name:'청년센터 · 예시 공간',capacity:8,cost:8000,slots:planningSlots.slice(0,3),activities:['밥 한 끼','보드게임','커피']},
 {id:'walk',name:'청년센터 앞 · 예시 산책 코스',capacity:10,cost:0,slots:[planningSlots[1],planningSlots[3]],activities:['산책']}
];
export function dateText(date:string){return new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Seoul'}).format(new Date(date+'T12:00:00+09:00'))}
export function addMinutes(time:string,minutes:number){const [h,m]=time.split(':').map(Number);const total=h*60+m+minutes;return `${String(Math.floor(total/60)%24).padStart(2,'0')}:${String(total%60).padStart(2,'0')}`}
export function requestSignature(state:Pick<State,'gatheringRequest'|'venues'>){return JSON.stringify({request:state.gatheringRequest?.consent?state.gatheringRequest:null,venues:state.venues||defaultVenues})}
export function makeProposal(state:State):Proposal|null{
 const request=state.gatheringRequest;if(!request?.consent||!request.slots.length||!request.activities.length)return null;
 const venues=state.venues||defaultVenues;
 for(const slot of request.slots.filter(s=>planningSlots.includes(s)).sort()){
  for(const activity of request.activities.filter(a=>planningActivities.includes(a))){
   const venue=venues.find(v=>v.slots.includes(slot)&&v.activities.includes(activity)&&v.capacity>=1&&Number.isInteger(v.capacity)&&v.capacity<=50&&Number.isFinite(v.cost)&&v.cost>=0&&v.name.trim());
   if(!venue)continue;
   const [date,start]=slot.split('|');
   const title=activity==='산책'?'같이 걷는 저녁 어울렁':activity==='보드게임'?'한 판 하며 어울렁':activity==='커피'?'커피 한 잔, 같이 어울렁':'밥 한 끼로 시작하는 어울렁';
   return {signature:requestSignature(state),venueId:venue.id,interestCount:1,event:{id:`plan-${date}-${start.replace(':','')}-${venue.id}`,date,start,end:addMinutes(start,120),rideTimes:[addMinutes(start,140),addMinutes(start,160)],title,meetingPoint:venue.name.trim(),activity:activity==='산책'?'동네 한 바퀴':activity==='보드게임'?'보드게임 한 판':activity==='커피'?'커피와 수다':'같이 저녁 먹기',capacity:venue.capacity,cost:venue.cost?`1인 예상 ${venue.cost.toLocaleString('ko-KR')}원 · 현장 각자 부담`:'별도 참가비 없음',source:'operator'},reasons:[`${dateText(date)} ${start}에 가능해요.`,`희망 활동 ‘${activity}’을 할 수 있는 장소예요.`,`수용 인원 ${venue.capacity}명, 현재 동의한 희망 1명. 참여 확정 인원이 아니에요.`],rideNote:request.ride==='needed'?`${request.destination||'귀가 동네 미입력'} 방향 귀가가 필요해요. 아직 운전자 연결은 없어요.`:request.ride==='share'?`${request.destination||'귀가 동네 미입력'} 방향 빈자리 나눔 의향이 있어요. 실제 귀가 신청과 재직 확인이 필요해요.`:'귀가는 직접 준비할 예정이에요.'};
  }
 }
 return null;
}
export function reviewProposal(state:State,proposal:Proposal,review:Review):Gathering{
 if(!review.place||!review.cost||!review.ride)throw new Error('장소·비용·귀가 안내를 모두 확인해 주세요.');
 const latest=makeProposal(state);
 if(!latest||latest.signature!==proposal.signature||JSON.stringify(latest.event)!==JSON.stringify(proposal.event))throw new Error('희망이나 장소 조건이 바뀌었어요. 제안을 다시 만들어 주세요.');
 return {...latest.event};
}
export function gatheringImage(event:Gathering){return event.activity==='보드게임 한 판'?'/generated/cute-games.png':event.activity==='동네 한 바퀴'?'/generated/cute-walk.png':event.activity==='커피와 수다'?'/generated/cute-coffee.png':'/generated/cute-dinner.png'}
