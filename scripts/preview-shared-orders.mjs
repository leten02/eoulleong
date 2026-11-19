// Isolated local browser verification only. Never connects to a hosted database.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import pg from 'pg';
import {createCommunityHandler} from '../server/community.mjs';
import {seal,unseal} from '../server/kakao.mjs';
const connection=process.env.ORDER_TEST_DB;if(!connection)throw Error('Set ORDER_TEST_DB to a migrated local test database.');
const parsed=new URL(connection);if(!['127.0.0.1','localhost'].includes(parsed.hostname)||!parsed.pathname.startsWith('/eoulleong_orders_test_'))throw Error('Only an isolated local test database is allowed.');
const pool=new pg.Pool({connectionString:connection,max:5});
const port=5189,origin=`http://127.0.0.1:${port}`,secret='shared-orders-local-preview-only';
const env={DATABASE_URL:'isolated-local-test',COMMUNITY_ENABLED:'true',COMMUNITY_TEST_MODE:'true',APP_ORIGIN:origin,SESSION_SECRET:secret,ADMIN_KAKAO_IDS:'qa:preview:admin'};
const request=async(subject,op,data={})=>(await pool.query('SELECT eoulleong.request($1,$2,true,$3,$4::jsonb) AS data',[subject,subject==='qa:preview:admin',op,JSON.stringify(data)])).rows[0].data;
if(process.argv.includes('--seed')){
 const day=new Date(Date.now()+86400000+9*3600000).toISOString().slice(0,10);
 for(const [i,kind] of ['split','visit'].entries())await request('qa:preview:host','order.create',{clientId:`00000000-0000-4000-8000-00000000000${i+1}`,persona:{name:'모아',avatar:'grape',accessory:'wave',nameMode:'nickname',mood:''},plan:{mode:'self'},event:{title:i?'[테스트] 함께 받는 식물 분갈이':'[테스트] 나눠 먹는 저녁 한 상',activity:i?'커피와 수다':'같이 저녁 먹기',startsAt:`${day}T18:30:00+09:00`,endsAt:`${day}T19:30:00+09:00`,meetingPoint:'테스트 공개 장소 · 옥천읍',capacity:30,cost:'테스트 · 결제 없음',rideTimes:['19:30']},order:{kind,item:i?'작은 화분 1개 · 분갈이 흙과 작업 포함':'1인분 · 밥과 반찬 구성',unit:i?'건':'인분',unitPrice:i?12000:6000,minimum:3,maximum:8,deadline:`${day}T16:00:00+09:00`,supplier:'테스트 제공자'}});
 await request('qa:preview:host','event.create',{clientId:'00000000-0000-4000-8000-000000000003',persona:{name:'모아',avatar:'grape',accessory:'book',nameMode:'nickname',mood:''},plan:{mode:'self'},event:{title:'[테스트] 퇴근하고 보드게임 한 판',description:'처음 하는 사람도 함께 규칙을 배워요.',activity:'보드게임 한 판',startsAt:`${day}T18:30:00+09:00`,endsAt:`${day}T19:30:00+09:00`,meetingPoint:'옥천읍 테스트 공개 장소',capacity:6,cost:'음료 각자 부담 · 테스트 약속',rideTimes:['19:30']}});
}
const handler=createCommunityHandler(env,async(_env,subject,_admin,_test,op,data)=>request(subject,op,data));
const base=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.jpg':'image/jpeg'};
const json=(res,data)=>{res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(data))};
createServer(async(req,res)=>{try{
 const url=new URL(req.url,origin);
 if(url.pathname==='/api/community')return await handler(req,res);
 if(url.pathname==='/api/kakao-config')return json(res,{loginEnabled:true,mapsKey:'',previewIdentity:true});
 if(url.pathname==='/api/session'){const cookie=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('eoulleong_session='));const session=unseal(cookie?.slice(18)||'',secret);return json(res,{user:session?{id:session.id}:null});}
 if(url.pathname==='/api/kakao-login'||url.pathname==='/__test/login'){
  const actor=['guest','host','other','admin'].includes(url.searchParams.get('actor'))?url.searchParams.get('actor'):'guest';
  const subject='qa:preview:'+actor;await request(subject,'bootstrap');
  res.setHeader('Set-Cookie',`eoulleong_session=${seal({id:subject,exp:Date.now()+3600000},secret)}; Path=/; HttpOnly; SameSite=Lax`);
  res.writeHead(302,{Location:'/?auth=success#today'});res.end();return;
 }
 if(url.pathname==='/api/logout'){res.setHeader('Set-Cookie','eoulleong_session=; Path=/; Max-Age=0');return json(res,{ok:true});}
 if(url.pathname.startsWith('/api/')){res.statusCode=503;return json(res,{error:'Local preview has no weather/map provider.'});}
 let file=resolve(base,'.'+decodeURIComponent(url.pathname));if(file!==base&&!file.startsWith(base+sep)){res.statusCode=403;res.end();return;}
 try{const body=await readFile(file);res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.end(body)}catch{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await readFile(resolve(base,'index.html')))}
 }catch(error){console.error(error.message);res.statusCode=500;json(res,{error:'Local preview failed.'})}
}).listen(port,'127.0.0.1',()=>console.log(`Isolated shared-order preview: ${origin}`));
