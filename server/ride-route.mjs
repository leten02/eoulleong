// Route from the public meeting place to the neighbourhood a ride goes to, via Kakao Mobility directions.
// Destinations are district offices, never a person's home: the app only knows the neighbourhood.
import {unseal} from './kakao.mjs';

export const rideAreas={
 '대전 동구':{lat:36.3119,lng:127.4549,label:'대전 동구청'},
 '대전 중구':{lat:36.3256,lng:127.4213,label:'대전 중구청'},
 '대전 서구':{lat:36.3554,lng:127.3838,label:'대전 서구청'},
 '대전 유성구':{lat:36.3623,lng:127.3563,label:'대전 유성구청'},
 '대전 대덕구':{lat:36.3466,lng:127.4156,label:'대전 대덕구청'},
 '옥천읍':{lat:36.3064,lng:127.5711,label:'옥천군청'},
};

// Keeps the drawn line light: at most `max` points, always including both ends.
export function thinPath(points,max=240){
 if(points.length<=max)return points;
 const step=(points.length-1)/(max-1);
 return Array.from({length:max},(_,i)=>points[Math.round(i*step)]);
}

export async function rideRoute(env,from,area,fetcher=fetch){
 const to=rideAreas[area];
 if(!to)throw Error('unknown_area');
 const base={from,to:{lat:to.lat,lng:to.lng,label:to.label},distance:null,duration:null,path:[[from.lat,from.lng],[to.lat,to.lng]],estimated:true};
 if(!env.KAKAO_REST_API_KEY)return base;
 try{
  const url=`https://apis-navi.kakaomobility.com/v1/directions?origin=${from.lng},${from.lat}&destination=${to.lng},${to.lat}&priority=RECOMMEND`;
  const response=await fetcher(url,{headers:{Authorization:'KakaoAK '+env.KAKAO_REST_API_KEY},signal:AbortSignal.timeout(8000)});
  if(!response.ok)return base;
  const route=(await response.json()).routes?.[0];
  if(!route||route.result_code!==0)return base;
  const points=[];
  for(const section of route.sections||[])for(const road of section.roads||[])for(let i=0;i+1<road.vertexes.length;i+=2)points.push([road.vertexes[i+1],road.vertexes[i]]);
  if(points.length<2)return base;
  return {...base,distance:route.summary.distance,duration:route.summary.duration,path:thinPath(points),estimated:false};
 }catch{return base}
}

function readCoordinate(value,min,max){const n=Number(value);return Number.isFinite(n)&&n>=min&&n<=max?n:null}

export function createRouteHandler(env=process.env,fetcher=fetch){return async function handle(req,res){
 const send=(status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','private, max-age=3600');res.end(JSON.stringify(data))};
 const url=new URL(req.url,'http://local');
 const cookie=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('eoulleong_session='));
 if(!env.SESSION_SECRET||!unseal(cookie?.slice(18)||'',env.SESSION_SECRET))return send(401,{error:'카카오 로그인 후 이용해 주세요.'});
 // Korea bounding box keeps the API from being used as a general routing proxy.
 const lat=readCoordinate(url.searchParams.get('lat'),33,39),lng=readCoordinate(url.searchParams.get('lng'),124,132),area=url.searchParams.get('area')||'';
 if(lat===null||lng===null||!rideAreas[area])return send(400,{error:'출발 장소와 동네를 확인해 주세요.'});
 return send(200,{data:await rideRoute(env,{lat,lng},area,fetcher)});
}}
export default createRouteHandler();
