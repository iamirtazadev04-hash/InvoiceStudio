import { memo } from 'react';
import { STORM } from '../data/storm';
import Bit from './Bit';

const STEPS = [
  ['Type it once', 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4'],
  ['The facts', 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3'],
  ['Send it', 'M3 11 21 3l-7 18-3-8z'],
  ['Your template', 'm5 12.5 4.5 4.5L19 7'],
];

const Storm = memo(function Storm() {
  return (
    <div id="storm" aria-hidden="true">
      {STORM.map((s, i) => (
        <div className="pc" key={i}>
          <Bit kind={s.bit} />
        </div>
      ))}
    </div>
  );
});

/* The tall section the invoice is pinned in. It sits below the WebGL canvas. */
export function Inside() {
  return (
    <section id="inside" aria-label="Inside every invoice">
      <div className="pin">
        <div className="in-dark" id="dark" />
        <div className="frame">
          <div className="in-num disp" id="num" aria-hidden="true">
            01
          </div>
          <div id="inBar" />
        </div>
      </div>
    </section>
  );
}

/* Its text and buttons, on a layer above the canvas. The engine swaps the headline and caption. */
export function InsideFront({ step, onStep }) {
  return (
    <div id="inFront">
      <div className="frame" id="fr">
        <h2 className="in-head disp" id="head" />
        <p className="in-cap" id="cap" />
        <div className="in-icons" id="icons">
          {STEPS.map(([label, path], i) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              className={step === i ? 'act' : undefined}
              onClick={() => onStep(i)}
            >
              <svg viewBox="0 0 24 24">
                <path d={path} />
              </svg>
            </button>
          ))}
        </div>
      </div>
      <Storm />
    </div>
  );
}
