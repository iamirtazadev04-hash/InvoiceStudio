export default function Intro({ done }) {
  return (
    <div id="intro" className={done ? 'off' : undefined} aria-hidden="true">
      <div className="stamp">
        <i className="mark" />
        Invoice XD
      </div>
    </div>
  );
}
