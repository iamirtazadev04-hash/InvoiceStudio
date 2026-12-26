'use client';

import './styles/scoped.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Header from './components/Header';
import Hero from './components/Hero';
import { Inside, InsideFront } from './components/Inside';
import Intro from './components/Intro';
import Maker from './components/Maker';
import PrintPaper from './components/PrintPaper';
import Shop from './components/Shop';
import { createEngine } from './engine/engine';
import { calm } from './lib/env';
import { NUMBER, toInvoice } from './lib/invoice';

const INITIAL_FORM = {
  business: '',
  client: 'Harbor & Pine Ltd.',
  currency: 'USD',
  tax: 5,
  items: [
    { id: 0, description: 'Brand identity design', quantity: 1, price: 1200 },
    { id: 1, description: 'Website layout', quantity: 5, price: 240 },
    { id: 2, description: 'Copywriting', quantity: 5, price: 60 },
  ],
};

/* Engine reports land in the DOM at once, in the frame that caused them, not one frame later. */
const now = (set) => (value) => flushSync(() => set(value));

export default function App() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [template, setTemplate] = useState(-1);
  const [nav, setNav] = useState({ active: -1, theme: '' });
  const [step, setStep] = useState(-1);
  const [entered, setEntered] = useState(false);
  const [autoplay, setAutoplay] = useState(!calm);
  const [made, setMade] = useState(0);
  const [printJob, setPrintJob] = useState(null);

  const invoice = useMemo(() => toInvoice(form), [form]);
  const change = useCallback((patch) => setForm((f) => ({ ...f, ...patch })), []);

  const engine = useRef(null);
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { invoice, template };
  });

  useEffect(() => {
    document.body.classList.add('locked');
    engine.current = createEngine(latest.current.invoice, {
      nav: now(setNav),
      step: now(setStep),
      template: now(setTemplate),
      enter: () => now(setEntered)(true),
      landed: () => now(setMade)((n) => n + 1),
    });
    return () => {
      engine.current.destroy();
      document.body.classList.remove('locked', 'dragging');
    };
  }, []);

  useEffect(() => engine.current.setInvoice(invoice), [invoice]);

  const tilt = useCallback((i, x, y) => engine.current.tiltCard(i, x, y), []);
  const pick = useCallback((i, make) => {
    engine.current.pressCard(i);
    if (make) engine.current.toMaker();
  }, []);

  const toggleAutoplay = () => {
    engine.current.setAutoplay(!autoplay);
    setAutoplay(!autoplay);
  };

  const savePdf = () =>
    engine.current.send(() => {
      flushSync(() => setPrintJob(latest.current));
      const title = document.title;
      document.title = `Invoice ${NUMBER} ${latest.current.invoice.business}`;
      print();
      document.title = title;
    });

  return (
    <div className="xd-reference">
      <canvas id="gl" aria-hidden="true" />
      <Intro done={entered} />
      <Header nav={nav} made={made} onNavigate={(id) => engine.current.goToSection(id)} />
      <main>
        <Hero
          business={form.business}
          autoplay={autoplay}
          onBusiness={(business) => change({ business })}
          onHold={(ms) => engine.current.hold(ms)}
          onNext={() => engine.current.next()}
          onAutoplay={toggleAutoplay}
          onMake={() => engine.current.toMaker()}
        />
        <Inside />
        <InsideFront step={step} onStep={(i) => engine.current.goToStep(i)} />
        <Shop onTilt={tilt} onPick={pick} />
        <Maker
          form={form}
          invoice={invoice}
          template={template}
          onChange={change}
          onTemplate={(i) => engine.current.wear(i)}
          onPdf={savePdf}
          onShare={() => engine.current.send()}
        />
      </main>
      <PrintPaper job={printJob} />
    </div>
  );
}
