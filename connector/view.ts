import { App } from '@modelcontextprotocol/ext-apps';
import type { getReadiness } from '../src/campaign/readiness';

type Card = ReturnType<typeof getReadiness> & { studioUrl?: string };
const app = new App({ name: 'Switchyard readiness', version: '0.1.0' });
const title = document.querySelector<HTMLHeadingElement>('#campaign')!;
const revision = document.querySelector<HTMLParagraphElement>('#revision')!;
const list = document.querySelector<HTMLElement>('#markets')!;
const button = document.querySelector<HTMLButtonElement>('#studio')!;
const feedback = document.querySelector<HTMLParagraphElement>('#feedback')!;
let studioUrl: string | undefined;

function showLinkWhenAvailable() {
  button.hidden = !(studioUrl && app.getHostCapabilities()?.openLinks);
}

function paragraph(text: string) {
  const p = document.createElement('p');
  p.textContent = text;
  return p;
}

app.ontoolresult = (result) => {
  const card = result.structuredContent as Card | undefined;
  list.replaceChildren();
  studioUrl = undefined;
  if (result.isError || !card || !Array.isArray(card.markets)) {
    title.textContent = 'Campaign unavailable';
    revision.textContent = 'Select the campaign ID from the exported snapshot.';
    showLinkWhenAvailable();
    return;
  }
  title.textContent = card.campaignName;
  revision.textContent = `Exported snapshot · revision ${card.revision}`;
  for (const market of card.markets) {
    const row = document.createElement('article');
    const line = document.createElement('div');
    line.className = 'line';
    const heading = document.createElement('h2');
    heading.textContent = market.region === 'DE' ? 'Germany' : 'United States';
    const state = document.createElement('span');
    state.className = 'state';
    state.textContent = market.status;
    line.append(heading, state);
    row.append(line);
    if (market.blocker) row.append(paragraph(market.blocker));
    row.append(paragraph(market.nextAction), paragraph(`Owner · ${market.owner}`));
    list.append(row);
  }
  studioUrl = card.studioUrl;
  showLinkWhenAvailable();
};
button.addEventListener('click', async () => {
  if (!studioUrl) return;
  try {
    const result = await app.openLink({ url: studioUrl });
    feedback.textContent = result.isError ? 'The host could not open the studio.' : '';
  } catch {
    feedback.textContent = 'The host could not open the studio.';
  }
});
app
  .connect()
  .then(showLinkWhenAvailable)
  .catch(() => {
    revision.textContent = 'Open this resource in an MCP Apps host to read a campaign snapshot.';
  });
