import {useState} from 'react';
import {Bookmark,Check} from 'lucide-react';
import {activityIdeas,type ActivityIdea} from './activity-ideas';
import {matchesHomeSearch} from './home-state';
import './home-recommendations.css';
const scenes={dinner:'/generated/cute-dinner.png',walk:'/generated/cute-walk.png',coffee:'/generated/cute-coffee.png',games:'/generated/cute-games.png'};
export default function HomeRecommendations({ready,busy,selected,onToggle,query='',onClearSearch}:{query?:string;onClearSearch?:()=>void;ready:boolean;busy:boolean;selected:readonly string[];onToggle:(idea:ActivityIdea,interested:boolean)=>void}){
 const [onlySaved,setOnlySaved]=useState(false);
 const visible=activityIdeas.filter(idea=>(!onlySaved||selected.includes(idea.activity))&&matchesHomeSearch(query,[idea.activity,idea.title,idea.description]));
 return <section className="home-recommendations" aria-labelledby="idea-heading">
  <div className="home-ideas-heading"><h2 id="idea-heading">어떤 어울렁이 좋아요?</h2><p>하고 싶은 활동을 담아두세요.</p></div>
  <div className="home-interest-filters" aria-label="활동 보기"><button type="button" aria-pressed={!onlySaved} onClick={()=>setOnlySaved(false)}>전체</button><button type="button" aria-pressed={onlySaved} onClick={()=>setOnlySaved(true)}>내 관심 활동{selected.length>0&&<span>{selected.length}</span>}</button></div>
  <div className="home-ideas-grid">{visible.map(idea=>{const interested=selected.includes(idea.activity);return <button disabled={!ready||busy} type="button" key={idea.id} className={`home-idea idea-${idea.id}${interested?' is-saved':''}`} aria-pressed={interested} aria-label={`${idea.activity} ${interested?'관심 취소':'관심 담기'}`} onClick={()=>onToggle(idea,!interested)}><div className="home-idea-top"><img className="home-idea-scene" src={scenes[idea.id]} alt="" loading="lazy"/><span className="home-idea-bookmark" aria-hidden="true">{interested?<Check size={16}/>:<Bookmark size={19}/>}</span></div><div className="home-idea-copy"><h3>{idea.activity}</h3><p>{idea.description}</p></div></button>})}</div>
  {!visible.length&&<div className="home-no-interests"><p>{query.trim()?'검색에 맞는 활동이 없어요.':'아직 담아둔 활동이 없어요.'}</p><button type="button" className="text-link" onClick={()=>{setOnlySaved(false);onClearSearch?.()}}>활동 전체 보기</button></div>}
 </section>;
}
