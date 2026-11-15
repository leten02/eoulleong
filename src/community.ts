import type {PublicCard,State} from './data';
export const interestOptions=['밥 한 끼','보드게임','산책','커피','책','음악'];
export const defaultPublicCard:PublicCard={intro:'',interests:[],avatar:'grape',visible:false};
export const previewMembers=[
 {id:'sample-1',nickname:'단풍',intro:'퇴근하고 편하게 밥 먹을 친구가 있으면 좋겠어요.',interests:['밥 한 끼','산책'],avatar:'grape'},
 {id:'sample-2',nickname:'모모',intro:'게임은 잘 몰라도 같이 배우는 건 좋아해요.',interests:['보드게임','커피'],avatar:'apricot'},
 {id:'sample-3',nickname:'밤톨',intro:'조용히 책 읽다가 수다 떠는 시간도 좋아요.',interests:['책','커피'],avatar:'sage'},
 {id:'sample-4',nickname:'여울',intro:'옥천의 작은 길들을 하나씩 걸어보고 싶어요.',interests:['산책','음악'],avatar:'grape'}
] as const;
export function publicView(profile:State['profile']){
 const card=profile.publicCard||defaultPublicCard;
 return {nickname:profile.nickname,avatar:card.avatar,intro:card.visible?card.intro:'',interests:card.visible?card.interests:[]};
}
export function opsSignature(state:State){return JSON.stringify({joined:state.joined,activity:state.activity,wishes:state.wishes||[],interests:state.profile.publicCard?.visible?(state.profile.publicCard.interests||[]):[],verification:state.profile.verification,ride:state.ride,meeting:state.joined?state.enrolledEvent:state.publishedEvent})}
export function createOpsDraft(state:State){
 const count=state.joined?1:0;
 const meeting=state.joined?state.enrolledEvent:state.publishedEvent;
 const day=meeting?`${Number(meeting.date.slice(5,7))}월 ${Number(meeting.date.slice(8))}일`:'11월 18일';
 const start=meeting?.start||'18:30',end=meeting?.end||'20:30',departure=meeting?.rideTimes[0]||'20:50',place=meeting?.meetingPoint||'청년센터 앞';
 const wishes=[...new Set([...(state.wishes||[]),...(state.joined&&state.profile.publicCard?.visible?(state.profile.publicCard.interests||[]):[])])].filter(x=>interestOptions.includes(x));
 const requested=(state.wishes||[]).filter(x=>interestOptions.includes(x));
 const priorities=requested.length?requested:wishes;
 const preference=priorities.includes('보드게임')?'저녁 먹고 간단한 보드게임':priorities.includes('산책')?'저녁 먹고 짧은 산책':'저녁 먹고 편하게 이야기';
 const tasks=[count===0?'관심 있는 사람부터 한 명씩 모집해요. 아직 신청자가 없으므로 개최 확정으로 안내하지 마세요.':'현재는 1명이 신청했어요. 한두 명을 더 모아 작은 저녁부터 시작할지 운영자가 판단해 주세요.',
  '같은 날의 활동을 별도 모임으로 나누지 말고, 한 번의 저녁으로 모아 주세요.',
  state.ride?(state.ride.status==='unavailable'?'현재 조건에 맞는 귀가가 없다고 안내했어요. 시간 조정이나 다른 귀가 방법을 참여자와 직접 확인해 주세요.':state.profile.verification!=='verified'?'귀가 신청 1건이 있어요. 재직 확인을 마친 뒤 연결해 주세요.':state.ride.driverId||state.ride.passengerIds?.length?'귀가 연결이 확정돼 있어요. 출발 시간·장소와 참여자에게 전달할 안내를 다시 확인해 주세요.':'귀가 신청 1건이 있어요. 운영자가 방향·시간·동성 조건과 빈자리를 직접 확인해 주세요.'):'아직 귀가 신청이 없어요. 신청자에게 귀가가 필요한지 먼저 확인해 주세요.',
  '장소 수용 인원과 식사 비용을 확인하고, 우천 시 실내 대안을 준비해 주세요.'];
 return {mode:'rules-preview' as const,count,wishes,signature:opsSignature(state),tasks,
  invitation:`같이 어울렁 하는 날.\n${day}, 옥천에서 함께해요.\n${start} ${place}에서 만나 ${meeting?.activity||preference} 시간을 보내려고 해요.\n직장이나 직급 대신 별명으로 인사해요. 처음 오는 분도 환영해요.\n참가비는 없고 식사·음료는 각자 부담해요. 귀가가 필요하면 별도로 신청해 주세요. 연결은 재직 확인 후 운영자가 확인합니다.\n※ 날짜·장소는 현재 제안용 예시로, 실제 모집 전 운영자 확인이 필요합니다.`,
  runbook:`${start} · 별명으로 인사하고 ${meeting?.activity||preference}\n모임 중 · 다음에 해보고 싶은 활동 한 가지씩 나누기\n${end} · 마무리와 귀가 신청 확인\n${departure}부터 · 확정된 귀가만 출발`,
  conversation:`오늘 일 얘기 말고 나누고 싶은 이야기는?\n옥천에서 다음에 같이 해보고 싶은 일은?\n${wishes.length?'함께 관심을 고른 '+wishes.join(', ')+' 이야기를 가볍게 꺼내보세요.':'처음에는 밥 취향이나 좋아하는 동네부터 물어보세요.'}`
 };
}
