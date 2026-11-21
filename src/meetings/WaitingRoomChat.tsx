import {useState,useRef,useEffect} from 'react';
import {ArrowDown,Send,Trash2,Flag} from 'lucide-react';
import {askReport} from '../safety/Safety';
import {FriendAvatar} from '../characters/FriendAvatar';
import Modal from '../ui/Modal';
import MascotMotion from '../characters/MascotMotion';
import {conversationQuestions} from '../characters/persona';
import type {CommunityMessage} from '../api/community-types';
export default function CommunityChat({messages,activity,busy,error,onSend,onDelete,connectionError=''}:{connectionError?:string;messages:CommunityMessage[];activity:string;busy:boolean;error:string;onSend:(body:string,clientId:string)=>Promise<boolean>;onDelete:(id:string)=>Promise<boolean>}){
 const [draft,setDraft]=useState(''),[questionIndex,setQuestionIndex]=useState(0),[deleteId,setDeleteId]=useState<string|null>(null),[unread,setUnread]=useState(false);
 const log=useRef<HTMLDivElement>(null),nearEnd=useRef(true),pending=useRef<{body:string;id:string}|null>(null);
 const lastId=messages.at(-1)?.id,questions=conversationQuestions(activity,'');
 useEffect(()=>{if(nearEnd.current){log.current?.scrollTo({top:log.current.scrollHeight,behavior:'instant'});setUnread(false)}else setUnread(true)},[lastId]);
 async function send(e:React.FormEvent){e.preventDefault();const body=draft.trim();if(!body||busy)return;if(pending.current?.body!==body)pending.current={body,id:crypto.randomUUID()};const ok=await onSend(body,pending.current.id);if(ok){setDraft(value=>value.trim()===body?'':value);pending.current=null;nearEnd.current=true;log.current?.scrollTo({top:log.current.scrollHeight,behavior:'instant'})}}
 return <section className="live-chat" aria-label="대기실 대화"><div className="section-title"><h2>만나기 전, 한마디</h2>{connectionError&&<span className="live-updates">연결 확인 필요</span>}</div>
 <div className="live-topic"><p>{questions[questionIndex%questions.length]}</p><button type="button" className="text-link" onClick={()=>setQuestionIndex(i=>i+1)}>다른 주제</button></div>
 <div ref={log} className="live-chat-log" role="log" aria-label="같은 모임의 대화" aria-live="polite" onScroll={()=>{const el=log.current;if(el)nearEnd.current=el.scrollHeight-el.scrollTop-el.clientHeight<50}}>
 {!messages.length?<div className="live-chat-empty"><MascotMotion action="wait"/><p>첫 인사를 남겨 주세요.</p></div>:messages.map(message=><article className={`live-message ${message.isMine?'mine':''}`} key={message.id}><FriendAvatar tone={message.avatar} accessory={message.accessory}/><div><header><strong>{message.name}</strong><time dateTime={message.createdAt}>{new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'}).format(new Date(message.createdAt))}</time>{message.canDelete&&<button className="icon-btn" aria-label={`${message.name} 메시지 삭제`} onClick={()=>setDeleteId(message.id)}><Trash2 size={14}/></button>}{!message.isMine&&<button className="icon-btn message-report" aria-label={`${message.name} 메시지 신고`} onClick={()=>askReport({kind:'message',targetId:message.id,name:`${message.name}: ${message.body.slice(0,40)}`})}><Flag size={13}/></button>}</header><p>{message.body}</p></div></article>)}
 </div>{unread&&<button className="text-link live-chat-unread" onClick={()=>{nearEnd.current=true;log.current?.scrollTo({top:log.current.scrollHeight,behavior:'smooth'});setUnread(false)}}>새 대화 보기<ArrowDown size={15}/></button>}
 <form className="live-chat-form" onSubmit={send}><label className="sr-only" htmlFor="room-message">대기실 메시지</label><textarea id="room-message" maxLength={500} rows={2} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="별명으로 편하게 이야기해요."/><div><span>{draft.length}/500</span><button className="btn primary" disabled={busy||!draft.trim()} type="submit">보내기<Send size={15}/></button></div></form>
 {deleteId&&<Modal title="메시지를 지울까요?" onClose={()=>setDeleteId(null)}><p className="modal-description">대기실에서 이 메시지가 사라져요.</p>{error&&<p className="form-error" role="alert">{error}</p>}<div className="button-row"><button className="btn outlined" onClick={()=>setDeleteId(null)}>유지하기</button><button className="btn danger" disabled={busy} onClick={async()=>{if(await onDelete(deleteId))setDeleteId(null)}}>삭제하기</button></div></Modal>}
 </section>;
}
