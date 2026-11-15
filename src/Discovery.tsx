import {useState,type ReactNode} from 'react';
import Modal from './Modal';
import HomeIntro from './HomeIntro';
import {dateText,gatheringImage,type Gathering} from './planning';
import {ArrowRight,Car,Check,ChevronRight,Footprints,Gamepad2,Users,Utensils} from 'lucide-react';
import {FriendAvatar} from './FriendAvatar';
import type {ParticipationPersona} from './persona';

export const programs = [
 {id:'dinner',category:'저녁',activity:'같이 저녁 먹기',title:'퇴근하고 같이 밥 먹어요',time:'18:30',location:'옥천읍 · 청년센터 앞 집결',image:'/generated/cute-dinner.png',alt:'포도색 친구들이 함께 밥을 먹는 일러스트',description:'같이 저녁을 먹고 편하게 이야기해요.',after:'저녁 먹고 편하게 이야기해요.',icon:Utensils},
 {id:'games',category:'보드게임',activity:'보드게임 한 판',title:'밥 먹고, 보드게임 한 판',time:'18:30',location:'옥천읍 · 청년센터 저녁 프로그램',image:'/generated/cute-games.png',alt:'포도색 친구들이 블록 게임을 하는 일러스트',description:'저녁을 먹고 보드게임을 해요. 규칙은 함께 익혀요.',after:'19:30부터 보드게임을 해요.',icon:Gamepad2},
 {id:'walk',category:'산책',activity:'동네 한 바퀴',title:'저녁 먹고 동네 한 바퀴',time:'18:30',location:'옥천읍 · 청년센터 앞 출발',image:'/generated/cute-walk.png',alt:'포도색 친구들이 동네를 함께 걷는 일러스트',description:'저녁을 먹고 가까운 길을 걸어요. 편한 신발로 와 주세요. 날씨에 따라 실내 활동으로 바뀔 수 있어요.',after:'19:30부터 근처를 가볍게 걸어요.',icon:Footprints}
];
export type Program = typeof programs[number];
const activityIdeas=[
 {id:'meal',wish:'밥 한 끼',title:'밥 한 끼',meta:'퇴근 후 같이 먹는 저녁',description:'혼자 먹기 아쉬운 날, 편한 식당에서 밥 먹고 이야기해요.',image:'/generated/cute-dinner.png',alt:'친구들이 함께 밥을 먹는 그림'},
 {id:'games',wish:'보드게임',title:'보드게임 한 판',meta:'처음이어도 같이 배워요',description:'가벼운 게임부터 시작해요. 규칙은 함께 익히면 돼요.',image:'/generated/cute-games.png',alt:'친구들이 블록 게임을 하는 그림'},
 {id:'walk',wish:'산책',title:'동네 한 바퀴',meta:'천천히 걷고 이야기해요',description:'저녁 먹고 근처를 가볍게 걸어요. 날씨 좋은 날 함께해요.',image:'/generated/cute-walk.png',alt:'친구들이 동네를 산책하는 그림'},
 {id:'coffee',wish:'커피',title:'커피와 수다',meta:'한 잔 옆에 작은 이야기',description:'좋아하는 음료를 마시며 요즘 관심 있는 것들을 나눠요.',image:'/characters/eoulleong.png',alt:'인사하는 어울렁 친구 그림'}
];
type ActivityIdea=typeof activityIdeas[number];

export default function Discovery({persona,planning,journey,event,joined,activity,status,onChoose,onRide,onMyEvening,onRoom,wishes,onWishesChange}:{persona?:ParticipationPersona;planning?:ReactNode;journey?:ReactNode;event:Gathering;joined:boolean;activity:string;status:string;onChoose:(program:Program)=>void;onRide:()=>void;onMyEvening:()=>void;onRoom:()=>void;wishes:string[];onWishesChange:(wishes:string[])=>void}){
 const [viewing,setViewing]=useState<ActivityIdea|null>(null);
 const toggle=(wish:string)=>onWishesChange(wishes.includes(wish)?wishes.filter(w=>w!==wish):[...wishes,wish]);
 return <div className="gathering-hub"><HomeIntro persona={joined?persona:undefined}/>{journey}<div className="hub-section-title feature-section-title"><h2>이번 어울렁</h2><span>예시 일정</span></div><article className="program-card hub-feature"><div className="program-cover"><button className="program-photo" onClick={()=>onChoose(programs[0])} aria-label="다음 어울렁 자세히 보기"><img src={gatheringImage(event)} alt={event.activity+' 그림'}/></button>{joined&&<span className="program-mine">참여 신청 완료</span>}</div><button className="program-body" onClick={()=>joined?onMyEvening():onChoose(programs[0])}><div className="program-date">{dateText(event.date)} · {event.start}</div><h2>{event.title}</h2><p>{event.meetingPoint}</p><div className="web-event-facts"><span><Utensils size={16}/>{event.cost}</span><span><Car size={16}/>{event.rideTimes[0]}부터 귀가 · 참여할 때 방향 선택</span></div><div className="public-return-routes"><span><Car size={15}/>귀가 방향 예시</span><strong>대전 방향 · 옥천읍</strong><small>{event.rideTimes.join(' / ')} 출발 · 연결 확정 전</small></div><div className="hub-count"><Users size={15}/><span>{joined?'내 신청 1명':'처음 와도 괜찮아요'}</span><span>정원 {event.capacity}명</span></div></button><button className="btn primary full" onClick={()=>joined?onMyEvening():onChoose(programs[0])}>{joined?'내 신청 확인':'이번 어울렁 참여하기'}<ArrowRight size={16}/></button></article>
 <button className="hub-room-card" onClick={onRoom}><div className="hub-room-top"><span><Users size={16}/>함께할 이웃</span></div><div className="hub-room-friends"><FriendAvatar tone="grape"/><FriendAvatar tone="apricot"/><FriendAvatar tone="sage"/><span><strong>이웃 소개 보기</strong></span><ChevronRight size={18}/></div><span className="subtle">예시 프로필</span></button>
 {planning}<section className="hub-wishes activity-library"><div className="hub-section-title"><h2>다음엔 이렇게 어울렁</h2></div><div className="activity-grid">{activityIdeas.map(item=><button key={item.id} className={`activity-tile ${item.id} ${wishes.includes(item.wish)?'picked':''}`} onClick={()=>setViewing(item)} aria-label={`${item.title} 활동 보기${wishes.includes(item.wish)?' · 희망에 담음':''}`}><span className="activity-cover"><img src={item.image} alt={item.alt}/>{wishes.includes(item.wish)&&<i><Check size={13}/></i>}</span><h3>{item.title}</h3><span className="activity-action">{wishes.includes(item.wish)?'희망에 담았어요':'자세히 보기'}<ChevronRight size={13}/></span></button>)}</div><small role="status">{wishes.length?`내 희망 ${wishes.length}개`:'희망 활동 · 모집 전'}</small></section>
 {viewing&&<Modal title="다음에 함께할 활동" onClose={()=>setViewing(null)}><div className={`activity-idea-detail ${viewing.id}`}><img src={viewing.image} alt={viewing.alt}/><span>다음 어울렁을 위한 희망</span><h2>{viewing.title}</h2><p>{viewing.description}</p><div className="inline-note"><Users size={17}/><p>활동 희망 · 참여 신청과 별도</p></div><button className="btn primary full" onClick={()=>{toggle(viewing.wish);setViewing(null)}}>{wishes.includes(viewing.wish)?'희망에서 빼기':'이 활동을 희망에 담기'}{wishes.includes(viewing.wish)?<Check size={16}/>:<ArrowRight size={16}/>}</button></div></Modal>}
 <button className="discovery-ride" onClick={onRide}><span><Car size={22}/></span><div><strong>{joined?status:'저녁 먹고, 돌아가는 길도 함께'}</strong><small>{joined?activity:'귀가 신청'}</small></div><ChevronRight size={18}/></button></div>
}
