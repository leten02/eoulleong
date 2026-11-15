import {defaultGathering,dateText,gatheringImage,type Gathering} from './planning';
import {CalendarDays,Check,MapPin} from 'lucide-react';

export default function GatheringCover({joined,room=false,event=defaultGathering}:{joined:boolean;nickname:string;room?:boolean;event?:Gathering}){
 return <section className="gathering-cover" aria-label="이번 어울렁 소개">
  <div className="gathering-cover-art"><img src={gatheringImage(event)} alt={event.activity+' 그림'}/></div>
  <div className="gathering-cover-body">
   <div className="gathering-cover-top"><span className="gathering-club-icon"><img src="/characters/eoulleong.png" alt=""/></span><span className={`gathering-status ${joined?'joined':'preview'}`}>{joined?<><Check size={14}/>참여 신청 완료</>:'모임 미리보기'}</span></div>
   <span className="gathering-eyebrow">같이 어울렁 하는 날</span>
   <h2>{event.title}</h2>
   <dl><div><dt><CalendarDays size={15}/>언제</dt><dd>{dateText(event.date)} · {event.start}</dd></div><div><dt><MapPin size={15}/>어디서</dt><dd>{event.meetingPoint}</dd></div></dl>
   {room&&<div className="gathering-room-label">함께할 사람들</div>}
  </div>
 </section>;
}
