import { StrictMode, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { App } from './App';
import { CampaignApp } from './campaign/CampaignApp';
import { PlatformScene } from './campaign/platform/PlatformScene';

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}
function Workspace() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const campaignEntry = import.meta.env.MODE === 'pages' || /switchyard[^/]*\.html$/i.test(location.pathname);
  const campaign = hash === '#/campaign' || hash.startsWith('#/campaign/') || (!hash && campaignEntry);
  if (!campaign) return <App />;
  return (
    <PlatformScene>
      <CampaignApp hash={hash} />
    </PlatformScene>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Workspace />
  </StrictMode>,
);
