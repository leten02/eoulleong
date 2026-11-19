import {createRoot} from 'react-dom/client';
import CommunityApp from './app/CommunityApp';
import {IdentityApp} from './api/Kakao';
import './styles/tokens.css';
import './styles/base.css';
import './styles/live.css';
import './styles/scene.css';

createRoot(document.getElementById('root')!).render(<IdentityApp>{(key,config)=><CommunityApp key={key} config={config}/>}</IdentityApp>);
