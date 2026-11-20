import type {AvatarTone} from './characters';
import type {CharacterAccessory} from './persona';
import {characterImage} from './characters';

// Accessories sit over the approved original artwork; the character is never redrawn.
export function CharacterProp({accessory}:{accessory:CharacterAccessory}){
 if(accessory==='wave')return null;
 // Staff look marks posts written by the 운영팀: a cap and a clipboard over the original art.
 if(accessory==='staff')return <svg className="character-prop prop-staff" viewBox="0 5 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="M26 34Q27 15 45 14Q60 14 62 31Z" fill="#35607f"/><path d="M33 22Q44 16 56 21" fill="none" stroke="#4d7b9c" strokeWidth="2.4" strokeLinecap="round"/><circle cx="45" cy="15.5" r="2.2" fill="#2a4d67"/><path d="M17 35Q30 28 62 31Q60 36 46 37Q30 38 17 37Z" fill="#2a4d67"/><circle cx="51" cy="25" r="3.4" fill="#f5bf68"/><g transform="rotate(-9 22 76)"><rect x="8" y="58" width="29" height="37" rx="3.5" fill="#b9865a"/><rect x="11.5" y="63" width="22" height="29" rx="1.5" fill="#fffaf0"/><rect x="16" y="55.5" width="13" height="6" rx="2" fill="#8d98a4"/><path d="M15 70H30M15 75.5H30M15 81H25" stroke="#c6b7a1" strokeWidth="2" strokeLinecap="round"/><path d="M14.5 86.5l2.2 2.2 4-4.4" fill="none" stroke="#3d7e5c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g></svg>;
 return <svg className={`character-prop prop-${accessory}`} viewBox="0 0 100 100" aria-hidden="true">
  {accessory==='meal'?<><path d="M18 52Q20 83 50 84Q80 83 82 52Z" fill="#f5bf68"/><ellipse cx="50" cy="52" rx="32" ry="10" fill="#fff4da"/><path d="M25 49Q28 35 37 40Q44 26 51 38Q64 29 70 43Q80 42 77 51" fill="#fffdf5"/><path d="M24 65Q50 77 76 65" fill="none" stroke="#d7913f" strokeWidth="3" strokeLinecap="round"/><path d="M87 50L91 20" stroke="#526958" strokeWidth="5" strokeLinecap="round"/><ellipse cx="92" cy="16" rx="6" ry="10" fill="#6d8974"/></>:
  accessory==='book'?<><path d="M10 29Q30 23 50 36Q70 23 90 29V78Q71 73 50 85Q29 73 10 78Z" fill="#3d7e87"/><path d="M15 24Q33 20 50 33Q67 20 85 24V73Q67 69 50 80Q33 69 15 73Z" fill="#fff8e8"/><path d="M50 34V79M24 38L40 43M24 49L40 54M60 43L76 38M60 54L76 49" fill="none" stroke="#c6b7a1" strokeWidth="2.5" strokeLinecap="round"/></>:
  <><path d="M19 10Q45 25 78 69" fill="none" stroke="#be7844" strokeWidth="7" strokeLinecap="round"/><rect x="40" y="51" width="47" height="37" rx="10" fill="#e7a45f"/><path d="M40 61Q64 78 87 61V57Q87 49 78 49H49Q40 49 40 57Z" fill="#f6bd7e"/><rect x="60" y="64" width="7" height="9" rx="2" fill="#faf4e4"/><path d="M68 43Q76 27 88 31Q87 44 73 47" fill="#718d61"/></>}
 </svg>;
}
export function FriendAvatar({tone='grape',accessory='wave',className=''}:{tone?:AvatarTone;accessory?:CharacterAccessory;className?:string}){
 return <span className={`friend-avatar ${tone} look-${accessory} ${className}`}><img src={characterImage(tone)} alt=""/><CharacterProp accessory={accessory}/></span>;
}
