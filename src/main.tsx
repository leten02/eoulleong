import {createRoot} from 'react-dom/client';
import CommunityApp from './CommunityApp';
import {IdentityApp} from './Kakao';
import './tokens.css';import './style.css';import './native.css';import './discovery.css';import './playful.css';import './community.css';import './readability.css';import './color-roles.css';import './responsive-web.css';import './typography.css';import './characters.css';import './journey-flow.css';import './community-live.css';import './brand-wordmark.css';import './brand-experience.css';import './scene-surfaces.css';import './meeting-map.css';import './product-brand.css';import './ambient-scene.css';import './mobile-viewport.css';

createRoot(document.getElementById('root')!).render(<IdentityApp>{(key,config)=><CommunityApp key={key} config={config}/>}</IdentityApp>);
