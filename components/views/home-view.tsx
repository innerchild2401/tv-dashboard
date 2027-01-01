"use client";

import { useEffect, useRef, useState } from "react";
import { ro } from "@/i18n/ro";
import { RESOLUTION_DWELL_MS, type ResolutionPersonId } from "@/lib/resolutions/family";
import type { HomeModel, ResolutionCard, ResolutionColumn } from "@/lib/state/types";

export function HomeView({
  view,
  forcedPerson,
}: {
  view: HomeModel;
  forcedPerson?: ResolutionPersonId | null;
}) {
  const [tick, setTick] = useState(0);
  const previous = useRef<Map<string, number>>(new Map());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (forcedPerson) return;
    const timer = window.setInterval(() => {
      setTick((current) => current + 1);
    }, RESOLUTION_DWELL_MS);
    return () => window.clearInterval(timer);
  }, [forcedPerson]);

  const forcedIndex = forcedPerson ? view.people.findIndex((item) => item.id === forcedPerson) : -1;
  const index = view.people.length === 0 ? 0 : forcedIndex >= 0 ? forcedIndex : tick % view.people.length;
  const person = view.people[index] ?? view.people[0];

  useEffect(() => {
    if (!person) return;
    let fired = false;
    for (const column of person.columns) {
      for (const card of column.cards) {
        if (card.empty) continue;
        const before = previous.current.get(card.id);
        if (before !== undefined && before < 100 && card.progress >= 100) fired = true;
        previous.current.set(card.id, card.progress);
      }
    }
    if (fired) playConfetti(canvasRef.current);
  }, [person]);

  if (!person) {
    return (
      <section className="resolutions resolutions-empty" aria-label={view.title}>
        <header className="resolutions-head">
          <h2>
            Rezoluțiile noastre <span>2027</span> <span aria-hidden="true">🎆</span>
          </h2>
        </header>
        <p className="resolutions-empty-copy">{view.emptyLabel ?? ro.resolutionsEmpty}</p>
        <footer className="resolutions-foot">
          <p className="resolutions-days">
            <span aria-hidden="true">🗓️</span>
            <span>{view.daysLeftLabel}</span>
          </p>
          <p className="resolutions-cheer">{view.cheer}</p>
          <span />
        </footer>
      </section>
    );
  }

  return (
    <section className={`resolutions person-${person.id}`} aria-label={view.title}>
      <canvas ref={canvasRef} className="resolutions-confetti" width={1280} height={720} aria-hidden="true" />
      <header className="resolutions-head">
        <h2>
          Rezoluțiile noastre <span>2027</span> <span aria-hidden="true">🎆</span>
        </h2>
        <div className="resolutions-switch">
          <ol className="resolutions-switcher" aria-label="Persoană">
            {view.people.map((item) => (
              <li key={item.id} className={item.id === person.id ? "active" : undefined}>
                <span aria-hidden="true">{item.emoji}</span>
                {item.id === person.id ? <span>{item.name}</span> : <span className="sr-only">{item.name}</span>}
              </li>
            ))}
          </ol>
          <em>
            {index + 1} / {view.people.length}
          </em>
        </div>
      </header>

      <div className="resolutions-body">
        <aside className="resolutions-hero" style={{ background: person.panel }}>
          <span className="doodle plus" aria-hidden="true">
            +
          </span>
          <span className="doodle wave" aria-hidden="true">
            ~
          </span>
          <span className="doodle star" aria-hidden="true">
            ★
          </span>
          <div className="resolutions-avatar" aria-hidden="true">
            {person.emoji}
          </div>
          <p className="resolutions-name">{person.name}</p>
          <Ring percent={person.total} color={person.ring} size={168} label={person.progressLabel} />
          <p className="resolutions-done">{person.doneLabel}</p>
        </aside>

        <div className="resolutions-columns">
          {person.columns.map((column) => (
            <Column key={column.id} column={column} />
          ))}
        </div>
      </div>

      <footer className="resolutions-foot">
        <p className="resolutions-days">
          <span aria-hidden="true">🗓️</span>
          <span>{view.daysLeftLabel}</span>
        </p>
        <p className="resolutions-cheer">{view.cheer}</p>
        {view.sample ? <span className="resolutions-sample">{ro.resolutionsSample}</span> : <span />}
      </footer>
    </section>
  );
}

function Column({ column }: { column: ResolutionColumn }) {
  return (
    <section className={`resolutions-col cat-${column.id}`}>
      <header>
        <h3>
          {column.label} <span aria-hidden="true">{column.id === "familial" ? "🧡" : column.id === "profesional" ? "💙" : "💜"}</span>
        </h3>
        <Ring percent={column.percent} color="#24184a" size={42} compact />
      </header>
      <ul>
        {column.cards.map((card) => (
          <Card key={card.id} card={card} category={column.id} />
        ))}
      </ul>
    </section>
  );
}

function Card({ card, category }: { card: ResolutionCard; category: ResolutionColumn["id"] }) {
  if (card.empty) {
    return <li className="resolution-card empty" aria-hidden="true" />;
  }
  const long = card.text.length > 26;
  return (
    <li className={`resolution-card${card.done ? " done" : ""}${long ? " long" : ""}`}>
      <p className="resolution-text">{card.text}</p>
      <div className="resolution-meta">
        <span className="resolution-emoji" aria-hidden="true">
          {card.emoji}
        </span>
        <span className={`resolution-bar cat-${category}${card.done ? " done" : ""}`}>
          <span style={{ width: `${card.progress}%` }} />
        </span>
        <span className="resolution-pct">{card.done ? <span className="resolution-check" aria-label="finalizată">✓</span> : `${card.progress}%`}</span>
      </div>
    </li>
  );
}

function Ring({
  percent,
  color,
  size,
  label,
  compact = false,
}: {
  percent: number;
  color: string;
  size: number;
  label?: string;
  compact?: boolean;
}) {
  const stroke = compact ? 5 : 12;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const dash = (Math.max(0, Math.min(100, percent)) / 100) * circ;
  return (
    <div className={compact ? "resolution-ring compact" : "resolution-ring"} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill={compact ? "#fff" : "#fffdf8"}
          stroke={compact ? "#fff" : "rgba(255,255,255,0.55)"}
          strokeWidth={compact ? 0 : stroke}
        />
        {compact ? null : (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth={stroke}
          />
        )}
        {compact ? null : (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circ}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <div className="resolution-ring-label">
        <strong>{percent}%</strong>
        {label ? <span>{label}</span> : null}
      </div>
    </div>
  );
}

function playConfetti(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const colors = ["#FFE566", "#FF7EBE", "#4EE0B0", "#7AA7FF", "#FF9A4A"];
  const bits = Array.from({ length: 42 }, (_, index) => ({
    x: Math.random() * 1280,
    y: -20 - Math.random() * 80,
    vx: -1.4 + Math.random() * 2.8,
    vy: 2.2 + Math.random() * 2.4,
    size: 5 + Math.random() * 6,
    color: colors[index % 5]!,
    rot: Math.random() * Math.PI,
  }));
  let frame = 0;
  const tick = () => {
    frame += 1;
    ctx.clearRect(0, 0, 1280, 720);
    for (const bit of bits) {
      bit.x += bit.vx;
      bit.y += bit.vy;
      bit.rot += 0.08;
      ctx.save();
      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.rot);
      ctx.fillStyle = bit.color;
      ctx.fillRect(-bit.size / 2, -bit.size / 2, bit.size, bit.size * 0.6);
      ctx.restore();
    }
    if (frame < 90) window.requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, 1280, 720);
  };
  window.requestAnimationFrame(tick);
}

