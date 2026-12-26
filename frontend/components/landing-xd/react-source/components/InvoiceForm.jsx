import { useEffect, useRef } from 'react';
import { F } from '../data/templates';
import { CURRENCIES, MAX_LINES } from '../lib/invoice';

const FIELDS = [
  ['description', 'Description', { type: 'text', maxLength: 40 }],
  ['quantity', 'Quantity', { type: 'number', min: 0, step: 'any', inputMode: 'decimal' }],
  ['price', 'Price', { type: 'number', min: 0, step: 'any', inputMode: 'decimal' }],
];

function LineItems({ items, onChange }) {
  const list = useRef(null);
  const nextId = useRef(items.length);
  const added = useRef(false);

  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    list.current.lastChild.querySelector('input').focus();
  }, [items.length]);

  const edit = (id, key, value) => onChange(items.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  const remove = (id) => items.length > 1 && onChange(items.filter((r) => r.id !== id));
  const add = () => {
    added.current = true;
    onChange([...items, { id: nextId.current++, description: '', quantity: 1, price: 0 }]);
  };

  return (
    <>
      <div>
        <div className="ith">What you did, how many, price each</div>
        <div id="items" ref={list}>
          {items.map((item, n) => (
            <div className="it" key={item.id}>
              {FIELDS.map(([key, label, props]) => (
                <input
                  key={key}
                  {...props}
                  aria-label={`${label}, line ${n + 1}`}
                  value={item[key]}
                  onChange={(e) => edit(item.id, key, e.target.value)}
                />
              ))}
              <button type="button" aria-label={`Remove line ${n + 1}`} onClick={() => remove(item.id)}>
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
      <button className="plus" id="add" type="button" disabled={items.length >= MAX_LINES} onClick={add}>
        Add a line
      </button>
    </>
  );
}

export default function InvoiceForm({ form, template, onChange, onTemplate }) {
  const set = (key) => (e) => onChange({ [key]: e.target.value });

  return (
    <form className="form" id="form" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
      <div className="sw" id="sw" role="group" aria-label="Template">
        {F.map((f, i) => (
          <button
            key={f.id}
            type="button"
            style={{ background: f.sw }}
            title={f.n.join(' ')}
            aria-label={f.n.join(' ')}
            aria-pressed={template === i}
            onClick={() => onTemplate(i)}
          />
        ))}
      </div>
      <div className="f2">
        <label>
          Your business
          <input id="fz" maxLength={32} placeholder="Northline Studio" value={form.business} onChange={set('business')} />
        </label>
        <label>
          Client
          <input id="fc" maxLength={34} value={form.client} onChange={set('client')} />
        </label>
      </div>
      <LineItems items={form.items} onChange={(items) => onChange({ items })} />
      <div className="f2">
        <label>
          Currency
          <select id="fcur" value={form.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Tax %
          <input
            id="ftax"
            type="number"
            min="0"
            max="100"
            step="any"
            inputMode="decimal"
            value={form.tax}
            onChange={set('tax')}
          />
        </label>
      </div>
    </form>
  );
}
