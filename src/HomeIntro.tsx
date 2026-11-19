import {useEffect,useState} from 'react';
import {ArrowRight,Car,MessageCircle,Utensils} from 'lucide-react';
import BrandWordmark from './BrandWordmark';
import Modal from './Modal';
import MascotMotion from './MascotMotion';
import {FriendAvatar} from './FriendAvatar';
import type {ParticipationPersona} from './persona';
import './splash.css';

type Phase='logo'|'hello'|'together';
export default function HomeIntro({manual=false}:{persona?:ParticipationPersona;manual?:boolean}){
 const [open,setOpen]=useState(false),[phase,setPhase]=useState<Phase>('logo');
 useEffect(()=>{
  if(manual)return;
  // Never cover authentication returns, drafts or an already-open form.
  try{if(localStorage.getItem('eoulleong-intro-seen')||sessionStorage.getItem('eoulleong-auth-resume')||sessionStorage.getItem('eoulleong-live-login-intent')||location.search)return}catch{return}
  const timer=setTimeout(()=>{if(!document.querySelector('dialog[open]'))setOpen(true)},250);
  return()=>clearTimeout(timer);
 },[manual]);
 useEffect(()=>{
  if(!open)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){setPhase('together');return}
  setPhase('logo');
  const hello=setTimeout(()=>setPhase('hello'),700),together=setTimeout(()=>setPhase('together'),3300);
  return()=>{clearTimeout(hello);clearTimeout(together)};
 },[open]);
 function closeIntro(){try{localStorage.setItem('eoulleong-intro-seen','1')}catch{}setOpen(false)}
 function seeGathering(){closeIntro();if(location.hash&&location.hash!=='#today')location.hash='today';requestAnimationFrame(()=>requestAnimationFrame(()=>{document.querySelector('.home-mascot-hero, .live-feed-heading, .hub-feature')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});document.querySelector<HTMLButtonElement>('.home-hero-actions .btn, .live-feed-heading .btn, .hub-feature>.btn')?.focus({preventScroll:true})}))}
 return <>
  {manual&&<button className="text-link splash-reopen" onClick={()=>setOpen(true)}>포동이와 어울렁 소개<ArrowRight size={16}/></button>}
  {open&&<Modal title={'혼자 필요한 만큼,\n함께 어울렁.'} variant="intro" onClose={closeIntro}>
   <div className={`splash-content splash-${phase}`}>
    <div className="splash-brand" aria-hidden="true"><img src="/brand-mark.svg" alt=""/><BrandWordmark/></div>
    <div className="splash-stage" aria-hidden="true">
     <span className="splash-sticker sticker-meal"><Utensils size={25}/></span><span className="splash-sticker sticker-chat"><MessageCircle size={25}/></span><span className="splash-sticker sticker-ride"><Car size={26}/></span>
     <span className="splash-friend splash-friend-left"><FriendAvatar tone="apricot" accessory="meal"/></span>
     <span className="splash-friend splash-friend-right"><FriendAvatar tone="sage" accessory="walk"/></span>
     <div className="splash-hero"><MascotMotion action={phase==='together'?'together':'wave'}/></div>
     <span className="splash-speech">{phase==='together'?'같이 집에 가자!':'같이 어울렁?'}</span>
     <div className="splash-ground"/>
    </div>
    <button className="btn full splash-start" onClick={seeGathering}>함께 주문 둘러보기<ArrowRight size={18}/></button>
   </div>
  </Modal>}
 </>;
}
