import { useLayoutEffect, useRef, useState } from 'react';

const LINKS = [
  ['flavors', 'Templates'],
  ['inside', 'Inside'],
  ['shop', 'Pick'],
  ['range', 'Create'],
];

/* `nav` is a new object whenever the section, the theme or the window size changes. */
export default function Header({ nav, made, onNavigate }) {
  const links = useRef([]);
  const [highlight, setHighlight] = useState();

  useLayoutEffect(() => {
    const a = links.current[nav.active];
    if (a) setHighlight({ left: a.offsetLeft, width: a.offsetWidth });
  }, [nav]);

  const go = (id) => (e) => {
    e.preventDefault();
    onNavigate(id);
  };

  return (
    <header className={nav.theme ? `nav ${nav.theme}` : 'nav'} id="nav">
      <a className="brand" href="https://www.invoicexd.com/" aria-label="Invoice XD home">
        <i className="mark" />
        <span>Invoice XD</span>
      </a>
      <nav className="pill" id="pill" aria-label="Main">
        <i className="hl" style={highlight} />
        {LINKS.map(([id, label], i) => (
          <a
            key={id}
            ref={(a) => {
              links.current[i] = a;
            }}
            href={`#${id}`}
            className={nav.active === i ? 'act' : undefined}
            aria-current={nav.active === i ? 'true' : undefined}
            onClick={go(id)}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="rt">
        <a className="login" href="https://www.invoicexd.com/login">Log in</a>
        <a className="start" href="https://www.invoicexd.com/signup">Sign up</a>
      </div>
    </header>
  );
}
