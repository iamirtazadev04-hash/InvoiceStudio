import { memo } from 'react';
import { calm, touch } from '../lib/env';
import { clamp } from '../lib/math';

const tilts = !touch && !calm;

/* The canvas is painted by the engine, which also toggles the "live" class. */
function TemplateCard({ template, index, onTilt, onPick }) {
  const name = template.n.join(' ');
  const delay = index * 0.08 + 's';

  const move = (e) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width) - 0.5;
    const y = clamp((e.clientY - r.top) / r.height) - 0.5;
    onTilt(index, x, y);
    c.style.transition = 'transform .15s,box-shadow .3s';
    c.style.transform = `perspective(1100px) translateY(-8px) rotateX(${-y * 12}deg) rotateY(${x * 12}deg)`;
    c.style.boxShadow = '0 26px 42px -18px rgba(60,40,15,.45)';
  };
  const leave = (e) => {
    const c = e.currentTarget;
    onTilt(index, 0, 0);
    c.style.transition = c.style.transform = c.style.boxShadow = '';
  };

  return (
    <article
      className="card"
      style={{ background: template.c, transitionDelay: `0s,0s,${delay},${delay}` }}
      onPointerMove={tilts ? move : undefined}
      onPointerLeave={tilts ? leave : undefined}
      onClick={(e) => onPick(index, e.target.tagName === 'BUTTON')}
    >
      <h3>{name}</h3>
      <div className="pk">
        <canvas />
      </div>
      <button className="add" type="button" aria-label={`Use ${name}`}>
        Use it
      </button>
    </article>
  );
}

export default memo(TemplateCard);
