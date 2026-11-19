import {createRoot} from 'react-dom/client';
import CommunityApp from './app/CommunityApp';
import {IdentityApp} from './api/Kakao';
import './styles/tokens.css';import './styles/style.css';import './styles/native.css';import './styles/discovery.css';import './styles/playful.css';import './styles/community.css';import './styles/readability.css';import './styles/color-roles.css';import './styles/responsive-web.css';import './styles/typography.css';import './styles/characters.css';import './styles/journey-flow.css';import './styles/community-live.css';import './styles/brand-wordmark.css';import './styles/brand-experience.css';import './styles/scene-surfaces.css';import './styles/meeting-map.css';import './styles/product-brand.css';import './styles/ambient-scene.css';import './styles/mobile-viewport.css';

createRoot(document.getElementById('root')!).render(<IdentityApp>{(key,config)=><CommunityApp key={key} config={config}/>}</IdentityApp>);
