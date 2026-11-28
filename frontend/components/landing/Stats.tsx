"use client";

const stats = [
  { title: "Live preview", label: "See your invoice as you edit" },
  { title: "PDF download", label: "Save a polished invoice" },
  { title: "Flexible delivery", label: "Share by email or WhatsApp" },
];

export default function Stats() {
  return (
    <section
      className="stats-section"
      aria-label="Invoice XD features"
    >
      {stats.map((stat) => (
        <div className="stats-item" key={stat.title}>
          <strong>{stat.title}</strong>
          <span>{stat.label}</span>
        </div>
      ))}
    </section>
  );
}
