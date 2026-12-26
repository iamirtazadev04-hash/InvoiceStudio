import { F } from '../data/templates';
import TemplateCard from './TemplateCard';
import useSeen from './useSeen';

export default function Shop({ onTilt, onPick }) {
  const [ref, seen] = useSeen();
  return (
    <section id="shop" ref={ref} className={seen}>
      <h2 className="disp lines">
        <span>
          <b>Grab</b>
        </span>
        <span>
          <b>a template</b>
        </span>
      </h2>
      <p className="cap">Five favourites from a gallery of eighteen. Same details, a different suit. Tap one to wear it.</p>
      <div className="cards" id="cards">
        {F.map((f, i) => (
          <TemplateCard key={f.id} template={f} index={i} onTilt={onTilt} onPick={onPick} />
        ))}
      </div>
    </section>
  );
}
