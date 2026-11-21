export function koreanToday(now=Date.now()){return new Date(now+9*3600000).toISOString().slice(0,10)}
export function calendarMonth(year:number,month:number){
 if(!Number.isInteger(year)||year<1900||year>2200||!Number.isInteger(month)||month<0||month>11)throw Error('올바른 달을 골라 주세요.');
 const start=new Date(Date.UTC(year,month,1)).getUTCDay(),last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 return Array.from({length:Math.ceil((start+last)/7)*7},(_,i)=>{const day=i-start+1;return day<1||day>last?null:{day,date:`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`}});
}
export function activityEmoji(activity:string){return ({'같이 저녁 먹기':'🍚','동네 한 바퀴':'🚶','커피와 수다':'☕','보드게임 한 판':'🎲','같이 운동하기':'🏸'} as Record<string,string>)[activity]||'📅'}
