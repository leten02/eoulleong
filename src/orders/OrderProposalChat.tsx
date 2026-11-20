import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Check,Send} from 'lucide-react';
import {CharacterPrompt} from '../ui/GuidedSheet';
import SavedIdentity from '../characters/SavedIdentity';
import DisabledHint from '../ui/DisabledHint';
import {emptyPersona,type ParticipationPersona} from '../characters/persona';
import {communityApi} from '../api/community-api';
import {orderTemplate,type OrderTemplateId} from './shared-orders';
import {CreateOrderForm,type OrderDraft} from './SharedOrders';
import type {CommunityUser} from '../api/community-types';
import '../community/greetings/greetings.css';

type Turn={role:'user'|'assistant';content:string};
const filledLabels:[keyof OrderDraft,string][]=[['item','받을 것'],['unitPrice','1단위 금액'],['minimum','최소 인원'],['maximum','최대 인원'],['date','이용 날짜'],['start','시간'],['deadline','신청 마감'],['place','만날 장소'],['supplier','가게·서비스']];
const needed:(keyof OrderDraft)[]=['item','unitPrice','minimum','date','start','deadline','place'];

// Group-order proposal in three steps: who I am → tell Podongi what to order → review the filled form.
export default function OrderProposalChat({kind,user,busy,mapsKey,onSubmit}:{kind:OrderTemplateId;user:CommunityUser;busy:boolean;mapsKey:string;onSubmit:(data:Record<string,unknown>)=>Promise<boolean>}){
 const [step,setStep]=useState<'who'|'chat'|'form'>('who');
 const [persona,setPersona]=useState<ParticipationPersona>(user.lastPersona||emptyPersona());
 const [turns,setTurns]=useState<Turn[]>([]),[input,setInput]=useState(''),[draft,setDraft]=useState<OrderDraft>({}),[thinking,setThinking]=useState(false),[error,setError]=useState('');
 const log=useRef<HTMLDivElement>(null);
 useEffect(()=>{const el=log.current;if(el)el.scrollTop=el.scrollHeight},[turns,thinking]);
 const template=orderTemplate(kind);
 const missing=needed.filter(k=>draft[k]===undefined);

 async function send(){
  const text=input.trim();if(!text||thinking)return;
  const next:Turn[]=[...turns,{role:'user',content:text}];setTurns(next);setInput('');setThinking(true);setError('');
  try{
   const reply=await communityApi<{reply:string;draft:OrderDraft}>('order.draft',{kind,turns:next.slice(-12)});
   setDraft(d=>({...d,...reply.draft}));
   setTurns([...next,{role:'assistant',content:reply.reply}]);
  }catch(e){setError(e instanceof Error?e.message:'포동이와 연결하지 못했어요.')}
  finally{setThinking(false)}
 }

 if(step==='form')return <div className="guided-body order-chat-form"><button type="button" className="text-link order-chat-back" onClick={()=>setStep('chat')}>← 포동이와 더 이야기하기</button><CreateOrderForm kind={kind} user={user} busy={busy} mapsKey={mapsKey} onSubmit={onSubmit} initial={draft} initialPersona={persona}/></div>;

 if(step==='who')return <section className="guided-flow order-chat">
  <div className="guided-body">
   <CharacterPrompt text="어떤 나로 제안할까요?"/>
   <div className="profile-form"><div className="form-card"><SavedIdentity value={persona} onChange={setPersona} previous={user.lastPersona||undefined} nameLabel="대기실에서 쓸 별명"/></div></div>
  </div>
  <footer className="guided-actions">
   <DisabledHint reason={!persona.name.trim()&&'대기실에서 쓸 별명을 적어 주세요.'}/>
   <button className="btn primary full" disabled={!persona.name.trim()} onClick={()=>setStep('chat')}>포동이와 제안 채우기<ArrowRight size={17}/></button>
   <button type="button" className="text-link" disabled={!persona.name.trim()} onClick={()=>setStep('form')}>직접 입력할게요</button>
  </footer>
 </section>;

 return <section className="guided-flow order-chat">
  <div className="guided-body" ref={log}>
   <CharacterPrompt text={`어떤 ${template.label}을 열까요?`}/>
   <p className="greeting-hint">{kind==='split'?'메뉴, 1인분 가격, 몇 명이 모이면 좋을지, 언제 어디서 받을지 편하게 말해 주세요.':'어떤 서비스를, 1건에 얼마에, 몇 명이 모이면 좋을지, 언제 어디서 받을지 말해 주세요.'} 연락처나 집 주소는 쓰지 마세요.</p>
   <ol className="greeting-log" aria-label="포동이와 나눈 대화">
    {turns.map((turn,i)=><li key={i} className={turn.role==='user'?'is-mine':'is-podongi'}><strong>{turn.role==='user'?'나':'포동이'}</strong><p>{turn.content}</p></li>)}
    {thinking&&<li className="is-podongi"><strong>포동이</strong><p>정리하고 있어요…</p></li>}
   </ol>
   {Object.keys(draft).length>0&&<div className="order-chat-filled" aria-label="채워진 항목">
    {filledLabels.map(([key,label])=>draft[key]!==undefined&&<span key={key}><Check size={14}/>{label} · {key==='unitPrice'?`${Number(draft.unitPrice).toLocaleString('ko-KR')}원`:key==='deadline'?String(draft.deadline).replace('T',' '):String(draft[key])}</span>)}
   </div>}
   {error&&<p className="form-error" role="alert">{error}</p>}
  </div>
  <footer className="guided-actions">
   <form className="greeting-composer" onSubmit={e=>{e.preventDefault();void send()}}>
    <input aria-label="포동이에게 주문 이야기하기" value={input} maxLength={400} onChange={e=>setInput(e.target.value)} placeholder={kind==='split'?'예: 토요일 저녁 7시 치킨 반반, 1인분 9천원':'예: 다음 주 화분 분갈이, 1건 1만2천원'}/>
    <button type="submit" className="btn primary" aria-label="보내기" disabled={thinking||!input.trim()}><Send size={17}/></button>
   </form>
   <button className="btn primary full" disabled={thinking||!turns.length} onClick={()=>setStep('form')}>{missing.length?`채운 내용 확인하기 · ${missing.length}개 남음`:'채운 내용 확인하기'}<ArrowRight size={17}/></button>
   <button type="button" className="text-link" onClick={()=>setStep('form')}>직접 입력할게요</button>
  </footer>
 </section>;
}
