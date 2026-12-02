import type { CSSProperties } from 'react';
import { campaignAsset } from '../assetUrl';
import './palm-motion.css';

// All positions refer to the unscaled engraving. A crown pivots at the top of
// its stationary trunk, while the two outer fans flex from the leaf whorl.
const palms = [
  { name: 'station', left: 40, top: 119, width: 154, height: 154, trunk: [121.5, 269], whorl: [120, 201] },
  { name: 'canopy', left: 121, top: 17, width: 191, height: 187, trunk: [209.5, 199], whorl: [211, 116] },
  { name: 'signal', left: 1702, top: 80, width: 219, height: 227, trunk: [1810.5, 300], whorl: [1811, 201] },
];
const sky = 'campaign/palm-sky.webp';
const crownImage = (name: string) => 'campaign/palm-' + name + '.webp';
export const palmImagePaths = [sky, ...palms.map(({ name }) => crownImage(name))];

function percent(value: number, range: number) {
  return (100 * value) / range + '%';
}

export function PalmMotion() {
  return (
    <div aria-hidden="true" className="sy-palms">
      <img className="sy-palm-sky" src={campaignAsset(sky)} alt="" />
      {palms.map(({ name, left, top, width, height, trunk, whorl }) => {
        const style = {
          left: percent(left, 1921),
          top: percent(top, 819),
          width: percent(width, 1921),
          height: percent(height, 819),
          transformOrigin: percent(trunk[0] - left, width) + ' ' + percent(trunk[1] - top, height),
          '--joint-x': percent(whorl[0] - left, width),
          '--joint-y': percent(whorl[1] - top, height),
        } as CSSProperties;
        const src = campaignAsset(crownImage(name));
        return (
          <div key={name} className={'sy-palm-tree sy-palm-' + name} style={style}>
            <div className="sy-palm-fan sy-palm-fan-crown">
              <img src={src} alt="" />
            </div>
            <div className="sy-palm-fan sy-palm-fan-left">
              <img src={src} alt="" />
            </div>
            <div className="sy-palm-fan sy-palm-fan-right">
              <img src={src} alt="" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
