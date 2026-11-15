import {useState} from 'react';
import {Check,Clipboard,RefreshCw,Sparkles} from 'lucide-react';
import type {State} from './data';
import {createOpsDraft,opsSignature} from './community';
type Draft=ReturnType<typeof createOpsDraft>;
function readDraft():Draft|null{try{const x=JSON.parse(localStorage.getItem('eoulleong-ops-draft')||'null');return x?.mode==='rules-preview'?x:null}catch{return null}}
export default function OpsAssistant({state}:{state:State}){
 const [draft,setDraft]=useState<Draft|null>(readDraft),[saved,setSaved]=useState(false),[notice,setNotice]=useState('');
 function generate(){setDraft(createOpsDraft(state));setSaved(false);setNotice('현재 입력된 현황으로 초안을 만들었어요. 내용을 검토해 주세요.')}
 function save(){if(!draft)return;try{localStorage.setItem('eoulleong-ops-draft',JSON.stringify(draft));setSaved(true);setNotice('검토한 초안을 이 브라우저에 저장했어요. 외부로 발송하지 않았어요.')}catch{setNotice('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.')}}
 async function copy(){if(!draft)return;try{await navigator.clipboard.writeText(draft.invitation);setNotice('모집 문구를 복사했어요. 발송 전 일정과 장소를 확인해 주세요.')}catch{setNotice('자동 복사가 안 돼요. 모집 문구를 직접 선택해 복사해 주세요.')}}
 const stale=draft&&draft.signature!==opsSignature(state);
 return <section className="ops-assistant"><div className="ops-title"><span><Sparkles size={21}/></span><div><h2>어울렁 운영 도우미</h2><p>모집부터 귀가까지, 이번 어울렁을 준비해요.</p></div></div><div className="ops-transparency"><strong>AI 연결 전 · 규칙 기반 미리보기</strong><p>실제 모델은 연결되지 않았어요. 현재 입력된 현황만 정리하며, 예시 참여자는 인원과 관심사에 포함하지 않아요.</p></div><div className="ops-facts"><div><small>실제 신청 · 로컬</small><strong>{state.joined?1:0}명</strong></div><div><small>귀가 신청</small><strong>{state.ride?1:0}건</strong></div><div><small>희망 활동</small><strong>{state.wishes?.length||0}개</strong></div></div><button className="btn primary full" onClick={generate}><RefreshCw size={16}/>{draft?'현재 현황으로 다시 만들기':'현황으로 운영 초안 만들기'}</button>{stale&&<p className="ops-stale">신청 현황이 바뀌었어요. 다시 만들면 최신 현황을 반영해요.</p>}
 {draft&&<><section className="ops-section"><h3>먼저 확인할 일</h3><ul>{draft.tasks.map(t=><li key={t}>{t}</li>)}</ul></section><label className="ops-section"><h3>모집 문구</h3><textarea aria-label="모집 문구 초안" rows={8} value={draft.invitation} onChange={e=>{setDraft({...draft,invitation:e.target.value});setSaved(false)}}/></label><button className="text-link" onClick={copy}><Clipboard size={15}/>모집 문구 복사</button><section className="ops-section"><h3>저녁 진행 순서</h3><p className="ops-pre">{draft.runbook}</p></section><section className="ops-section"><h3>어색할 때 꺼낼 이야기</h3><p className="ops-pre">{draft.conversation}</p></section><p className="ops-boundary">개최·취소, 재직 확인, 귀가 연결과 외부 발송은 운영자가 직접 결정해요. 이 도우미는 사람을 자동 배정하거나 알림을 발송하지 않아요.</p><button className="btn outlined full" onClick={save}>{saved?<><Check size={16}/>검토한 초안 저장됨</>:'검토한 초안 저장'}</button></>}
 <p className="ops-feedback" role="status">{notice}</p></section>;
}
