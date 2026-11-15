import {useLayoutEffect,useRef,type ReactNode} from 'react';
import MascotMotion,{type MascotAction} from './MascotMotion';

export default function PageScene({title,speech,action='wait',character,children,compact=false}:{title:string;speech:string;action?:MascotAction;character?:ReactNode;children?:ReactNode;compact?:boolean}){
 const ground=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const stage=ground.current,body=stage?.closest<HTMLElement>('.app-body');if(!stage||!body)return;
  const update=()=>body.style.setProperty('--page-scene-height',`${Math.ceil(stage.getBoundingClientRect().bottom-body.getBoundingClientRect().top+body.scrollTop+18)}px`);
  const observer=new ResizeObserver(update);observer.observe(stage);const main=stage.closest('main');if(main)observer.observe(main);window.addEventListener('resize',update);update();
  return()=>{observer.disconnect();window.removeEventListener('resize',update);body.style.removeProperty('--page-scene-height')};
 },[]);
 return <section className={`page-character-scene${compact?' is-compact':''}`} aria-label={title}><div className="page-character-ground" ref={ground}><span className="page-character-speech">{speech}</span><div className="page-character-art" aria-hidden="true">{character||<MascotMotion action={action}/>}</div></div>{!compact&&<div className="page-character-copy"><h1>{title}</h1>{children}</div>}</section>;
}
