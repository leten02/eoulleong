import {useLayoutEffect,type RefObject} from 'react';

// Ends the page landscape just below `ref`, so text after it always sits on the plain page.
export function useSceneEdge(ref:RefObject<HTMLElement|null>,active=true,gap=18){
 useLayoutEffect(()=>{
  const edge=ref.current,body=edge?.closest<HTMLElement>('.app-body');if(!active||!edge||!body)return;
  const update=()=>body.style.setProperty('--page-scene-height',`${Math.ceil(edge.getBoundingClientRect().bottom-body.getBoundingClientRect().top+body.scrollTop+gap)}px`);
  const observer=new ResizeObserver(update);observer.observe(edge);const main=edge.closest('main');if(main)observer.observe(main);window.addEventListener('resize',update);update();
  return()=>{observer.disconnect();window.removeEventListener('resize',update);body.style.removeProperty('--page-scene-height')};
 },[ref,active,gap]);
}
