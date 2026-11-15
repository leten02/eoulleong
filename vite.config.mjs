import weather from './server/weather.mjs';
import {defineConfig,loadEnv} from 'vite';
import {createCommunityHandler} from './server/community.mjs';
import {createHandler} from './server/kakao.mjs';
export default defineConfig(({mode})=>({plugins:[{name:'local-kakao-api',configureServer(server){const env={...process.env,...loadEnv(mode,process.cwd(),'')},handler=createHandler(env),community=createCommunityHandler(env);server.middlewares.use((req,res,next)=>{if(req.url?.startsWith('/api/'))(req.url.split('?')[0]==='/api/weather'?weather:req.url.split('?')[0]==='/api/community'?community:handler)(req,res).catch(()=>{res.statusCode=500;res.end()});else next()})}}]}));
