import {createRoot} from 'react-dom/client';
import CommunityApp from './app/CommunityApp';
import {IdentityApp} from './api/Kakao';
import './styles/tokens.css';
import './styles/base.css';
import './styles/live.css';
import './styles/scene.css';

// A shared /p/<id> link that reached the app shell (offline, local preview) still opens the post.
const shared=/^\/p\/([0-9a-f-]{36})\/?$/i.exec(location.pathname);
if(shared)history.replaceState(null,'','/#community/'+shared[1]);

createRoot(document.getElementById('root')!).render(<IdentityApp>{(key,config)=><CommunityApp key={key} config={config}/>}</IdentityApp>);
