import { memo, useRef } from 'react';
import Bit from './Bit';

/* left, top, size, rotation, kind */
const FLOATING = [
  [0.1, 0.21, 104, -18, 0],
  [0.875, 0.17, 92, 22, 1],
  [0.055, 0.6, 82, 12, null],
  [0.7, 0.115, 74, -10, 4],
  [0.235, 0.865, 70, 16, 2],
];

const FloatingBits = memo(function FloatingBits() {
  const small = innerWidth < 820;
  return FLOATING.map(([left, top, size, turn, kind], i) => {
    if (kind == null || (small && (i === 1 || i > 2))) return null;
    const side = small ? size * 0.55 + 'px' : `calc(${size}*var(--u))`;
    const style = { left: left * 100 + '%', top: top * 100 + '%', width: side, height: side, rotate: turn + 'deg' };
    return (
      <div className="bit blur-none" data-i={i} key={i} style={style}>
        <Bit kind={kind} />
      </div>
    );
  });
});

export default function Hero({ business, autoplay, onBusiness, onHold, onNext, onAutoplay, onMake }) {
  const input = useRef(null);

  const submit = (e) => {
    e.preventDefault();
    input.current.blur();
    onMake();
  };

  return (
    <section id="flavors">
      <div className="arc" id="arc" />
      <h1 className="disp">
        Free invoices,
        <br /> ready in
        <br /> 60 seconds.
      </h1>
      <button className="next" id="play" type="button" aria-label="Next template" onClick={onNext}>
        <svg viewBox="0 0 24 24">
          <path d="M4 12h15M13 6l6 6-6 6" />
        </svg>
      </button>
      {/* the engine writes the title and the counter: their letters animate one by one */}
      <p className="disp" id="title" aria-live="polite" />
      <form className="make" id="make" onSubmit={submit}>
        <input
          id="biz"
          ref={input}
          type="text"
          maxLength={32}
          autoComplete="organization"
          placeholder="Your business name"
          aria-label="Your business name"
          value={business}
          onChange={(e) => {
            onHold(4000);
            onBusiness(e.target.value);
          }}
          onFocus={() => onHold(6000)}
        />
        <button type="submit">Make mine</button>
      </form>
      <div className="disp" id="count" aria-hidden="true">
        01
      </div>
      <button id="auto" type="button" aria-pressed={autoplay} aria-label="Autoplay" onClick={onAutoplay}>
        <i>
          <svg viewBox="0 0 12 12">
            {autoplay ? (
              <>
                <rect x="1.500" y="1" width="3" height="10" rx="1" />
                <rect x="7.500" y="1" width="3" height="10" rx="1" />
              </>
            ) : (
              <path d="M2.500 1l8 5-8 5z" />
            )}
          </svg>
        </i>
        <span>Autoplay</span>
      </button>
      <FloatingBits />
    </section>
  );
}
