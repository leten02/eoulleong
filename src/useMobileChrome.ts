import {useLayoutEffect} from 'react';

const sceneColors:Record<string,string>={
 clear:'#e5f0f5',cloudy:'#dce8ed',rain:'#dce7ed',snow:'#e5edf3',sunset:'#f2d6c7',night:'#252c51',default:'#edf4ef',
};

// Safari's browser chrome and the standalone status area should match the scene.
export default function useMobileChrome(scene:string|null){
 useLayoutEffect(()=>{
  const root=document.documentElement;
  const theme=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const status=document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-status-bar-style"]');
  const previous={color:root.style.getPropertyValue('--app-chrome-color'),theme:theme?.content,status:status?.content};
  const mobile=window.matchMedia('(max-width:1023px)');
  const update=()=>{
   const color=mobile.matches?(sceneColors[scene||'default']||sceneColors.default):'#ffffff';
   root.style.setProperty('--app-chrome-color',color);
   if(theme)theme.content=color;
   if(status)status.content=mobile.matches&&scene==='night'?'black-translucent':'default';
  };
  update();mobile.addEventListener('change',update);
  return()=>{
   mobile.removeEventListener('change',update);
   if(previous.color)root.style.setProperty('--app-chrome-color',previous.color);else root.style.removeProperty('--app-chrome-color');
   if(theme&&previous.theme!==undefined)theme.content=previous.theme;
   if(status&&previous.status!==undefined)status.content=previous.status;
  };
 },[scene]);
}
