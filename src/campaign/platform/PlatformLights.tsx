import { useId } from 'react';
import './platform-lights.css';

export function PlatformLights({ parked }: { parked: boolean }) {
  const id = useId();

  return (
    <svg className="sy-platform-lights" viewBox="0 0 1921 819" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={id + '-amber'}>
          <stop stopColor="#fff4ae" />
          <stop offset=".52" stopColor="#ffe592" />
          <stop offset="1" stopColor="#f1ac4e" />
        </radialGradient>
        <radialGradient id={id + '-spill'}>
          <stop stopColor="#ffdf94" stopOpacity=".56" />
          <stop offset=".4" stopColor="#ffc572" stopOpacity=".32" />
          <stop offset=".76" stopColor="#ffb34b" stopOpacity=".11" />
          <stop offset="1" stopColor="#eaa14c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + '-bulb'}>
          <stop stopColor="#fffce4" stopOpacity=".85" />
          <stop offset=".36" stopColor="#fff3c6" stopOpacity=".66" />
          <stop offset=".68" stopColor="#ffe9b2" stopOpacity=".3" />
          <stop offset="1" stopColor="#ffd68b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Keep the two dark panes, engraved spindle, and iron rim of the switch stand. */}
      <g className="sy-switch-lantern">
        <ellipse cx="235" cy="616" rx="36" ry="38" fill={`url(#${id}-spill)`} opacity=".74" />
        <g fill={`url(#${id}-amber)`} opacity=".91">
          <path d="M217 615.1 Q217.2 601.3 233.7 597.8 L233.3 611.5 Q230.8 612.7 230.6 615.3 Z" />
          <path d="M238.5 617.3 L256.2 616.8 Q255 629.7 238.1 636 Q237.1 630.4 237.1 619.9 Q238.4 619.4 238.5 617.3 Z" />
        </g>
        <path
          d="M217.6 612 Q219.5 601.3 231.4 598.4 M241.2 635 Q254.1 629.4 255.5 619"
          fill="none"
          stroke="#ffe6a4"
          strokeWidth="1.15"
          opacity=".64"
        />
      </g>

      {/* The painted filament sits slightly left of the centre of its elliptical glass. */}
      {parked && (
        <g className="sy-headlight-ignite">
          <g className="sy-locomotive-headlight">
            <ellipse cx="1656" cy="312" rx="68" ry="70" fill={`url(#${id}-spill)`} opacity=".54" />
            <ellipse cx="1654.7" cy="312" rx="27" ry="33" fill={`url(#${id}-bulb)`} />
            <ellipse cx="1651.6" cy="312.5" rx="11.5" ry="13.6" fill={`url(#${id}-bulb)`} opacity=".66" />
          </g>
        </g>
      )}
    </svg>
  );
}
