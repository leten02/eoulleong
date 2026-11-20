import {useState,type FormEvent} from 'react';
import {Search} from 'lucide-react';
import {loadSdk} from '../map/kakao-maps-sdk';
import MeetingMap from '../map/MeetingMap';
import DisabledHint from '../ui/DisabledHint';
import type {DropPoint} from '../api/community-types';

type Choice={name:string;address:string;lat:number;lng:number};

// Where I get off on a ride home. Only I see the address; a matched driver sees a pin until arrival.
export default function DropPointForm({mapsKey,value,busy,onSave,onClear}:{mapsKey:string;value:DropPoint|null|undefined;busy:boolean;onSave:(data:{kind:'public'|'home';place:Choice&{id:string}})=>Promise<boolean>;onClear:()=>Promise<boolean>}){
 const [kind,setKind]=useState<'public'|'home'>(value?.kind||'public'),[query,setQuery]=useState(''),[results,setResults]=useState<Choice[]>([]),[picked,setPicked]=useState<Choice|null>(value?{name:value.name,address:value.address,lat:value.lat,lng:value.lng}:null),[consent,setConsent]=useState(false),[status,setStatus]=useState('');
 async function search(){
  if(!query.trim())return;setStatus('찾고 있어요…');setResults([]);
  try{
   await loadSdk(mapsKey);const k=window.kakao.maps;
   const places=()=>new Promise<Choice[]>(ok=>new k.services.Places().keywordSearch(query,(data:any[],state:string)=>ok(state==='OK'?data.slice(0,5).map(p=>({name:p.place_name,address:p.road_address_name||p.address_name,lat:Number(p.y),lng:Number(p.x)})):[])));
   const addresses=()=>new Promise<Choice[]>(ok=>new k.services.Geocoder().addressSearch(query,(data:any[],state:string)=>ok(state==='OK'?data.slice(0,5).map(a=>({name:a.road_address?.address_name||a.address_name,address:a.address_name,lat:Number(a.y),lng:Number(a.x)})):[])));
   const found=kind==='home'?[...await addresses(),...await places()].slice(0,5):await places();
   setResults(found);setStatus(found.length?'':'찾지 못했어요. 이름이나 주소를 다시 적어 주세요.');
  }catch{setStatus('검색을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.')}
 }
 async function submit(e:FormEvent){e.preventDefault();if(!picked||!consent)return;await onSave({kind,place:{id:kind,...picked}})}
 return <form className="profile-form drop-point-form" onSubmit={submit}>
  <section className="form-card"><h3>어디서 내릴까요?</h3>
   <div className="drop-kind" role="radiogroup" aria-label="내릴 곳 종류">{([['public','집 근처 공개 장소','아파트 정문·편의점 앞처럼 누구나 아는 곳'],['home','집 주소','집 앞까지 데려다줘요']] as const).map(([id,label,hint])=><button type="button" key={id} role="radio" aria-checked={kind===id} onClick={()=>{setKind(id);setResults([]);setStatus('')}}><strong>{label}</strong><small>{hint}</small></button>)}</div>
   <div className="drop-search"><input aria-label={kind==='home'?'집 주소 검색':'장소 검색'} placeholder={kind==='home'?'예: 옥천읍 중앙로 25':'예: ○○아파트 정문, 편의점 이름'} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void search()}}}/><button type="button" className="btn outlined" disabled={!query.trim()} onClick={()=>void search()}><Search size={16}/>검색</button></div>
   {status&&<p role="status" className="drop-status">{status}</p>}
   {results.length>0&&<div className="meeting-place-results">{results.map((r,i)=><button type="button" key={i} onClick={()=>{setPicked(r);setResults([])}}><strong>{r.name}</strong><span>{r.address}</span></button>)}</div>}
   {picked&&<MeetingMap mapsKey={mapsKey} name={picked.name} place={{id:'drop',...picked}} label="내릴 곳"/>}
  </section>
  <section className="form-card"><h3>누가 보나요?</h3>
   <p className="drop-privacy">주소 글자는 나만 볼 수 있어요. 귀가가 확정된 운전자에게만 모임 당일 지도 핀으로 보이고, 도착을 확인하면 운전자 화면에서 사라져요. 내 정보에서 언제든 지울 수 있어요. <a href="#privacy">개인정보 처리방침</a></p>
   <label className="checkbox-row"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>이 위치를 위 방식으로 저장하고, 함께 탈 운전자에게 지도 핀으로 보여주는 데 동의해요.</label>
  </section>
  <DisabledHint reason={!busy&&(!picked?'내릴 곳을 검색해서 골라 주세요.':!consent&&'저장하려면 동의에 체크해 주세요.')}/>
  <button className="btn primary full" disabled={busy||!picked||!consent}>{busy?'저장하고 있어요…':'내릴 곳 저장'}</button>
  {value&&<button type="button" className="text-link drop-clear" disabled={busy} onClick={()=>void onClear()}>저장한 내릴 곳 지우기</button>}
 </form>;
}
