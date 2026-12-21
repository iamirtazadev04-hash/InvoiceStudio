"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { FaStar } from "react-icons/fa";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

interface CardTestimonial {
  quote: string;
  name: string;
  designation: string;
  initials: string;
  rating?: number;
}

const TESTIMONIAL_CARDS: CardTestimonial[] = [
  {
    quote:
      "\"Invoice XD makes billing feel effortless. My clients get clean invoices and I get paid faster.\"",
    name: "Imam Athaya",
    designation: "Head of Design, Mokanata Studio",
    initials: "IA",
    rating: 5,
  },
  {
    quote:
      "\"It was my first time sending a multi-page invoice online and it worked flawlessly. Everything is crisp and reliable.\"",
    name: "Tariq Rahman",
    designation: "Finance Director, Crescent Labs",
    initials: "TR",
    rating: 5,
  },
  {
    quote:
      "\"The live preview saves our studio hours every week. We tweak line items, verify totals, and export PDFs in seconds.\"",
    name: "Sara Mitchell",
    designation: "Operations Lead, Northstar Studio",
    initials: "SM",
    rating: 5,
  },
  {
    quote:
      "\"Clients always compliment how polished our invoices look. Tracking drafts and payment terms finally feels organized.\"",
    name: "Nadia Karim",
    designation: "Founder, Atelier K",
    initials: "NK",
    rating: 5,
  },
  {
    quote:
      "\"No clutter, no guesswork. Just create, preview, and send professional invoices that reflect the quality of our work.\"",
    name: "Arif Raza",
    designation: "Managing Partner, Raza Digital",
    initials: "AR",
    rating: 5,
  },
];

function calculateGap(width: number) {
  return Math.max(44, Math.min(92, width * 0.24));
}

export default function AuthHighlight() {
  const reduceMotion = useReducedMotionPreference();
  const [activeIndex, setActiveIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState(420);
  const deckRef = useRef<HTMLDivElement>(null);
  const autoplayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const count = TESTIMONIAL_CARDS.length;

  useEffect(() => {
    function handleResize() {
      if (deckRef.current) {
        setContainerWidth(deckRef.current.offsetWidth);
      }
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const stopAutoplay = useCallback(() => {
    if (autoplayRef.current) {
      clearInterval(autoplayRef.current);
      autoplayRef.current = null;
    }
  }, []);

  const restartAutoplay = useCallback(() => {
    stopAutoplay();
    if (count > 1) {
      autoplayRef.current = setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % count);
      }, 4000);
    }
  }, [count, stopAutoplay]);

  useEffect(() => {
    if (reduceMotion) return;
    restartAutoplay();
    return stopAutoplay;
  }, [reduceMotion, restartAutoplay, stopAutoplay]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % count);
    if (!reduceMotion) restartAutoplay();
  }, [count, reduceMotion, restartAutoplay]);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
    if (!reduceMotion) restartAutoplay();
  }, [count, reduceMotion, restartAutoplay]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handlePrev, handleNext]);

  function getCardStyle(index: number): React.CSSProperties {
    const gap = calculateGap(containerWidth);
    let offset = index - activeIndex;
    if (offset > count / 2) offset -= count;
    if (offset < -count / 2) offset += count;

    const transition = reduceMotion
      ? "none"
      : "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease";

    if (offset === 0) {
      return {
        zIndex: 3,
        opacity: 1,
        pointerEvents: "auto",
        transform: "translateX(0px) scale(1) rotateY(0deg)",
        transition,
      };
    }
    if (offset === -1) {
      return {
        zIndex: 2,
        opacity: 0.78,
        pointerEvents: "auto",
        transform: `translateX(-${gap}px) scale(0.9) rotateY(10deg)`,
        transition,
      };
    }
    if (offset === 1) {
      return {
        zIndex: 2,
        opacity: 0.78,
        pointerEvents: "auto",
        transform: `translateX(${gap}px) scale(0.9) rotateY(-10deg)`,
        transition,
      };
    }
    const direction = offset < 0 ? -1 : 1;
    return {
      zIndex: 1,
      opacity: 0,
      pointerEvents: "none",
      transform: `translateX(${direction * gap * 1.9}px) scale(0.84) rotateY(${-direction * 12}deg)`,
      transition,
    };
  }

  return (
    <section
      className="auth-highlight auth-highlight--cards"
      aria-label="Customer testimonials"
      aria-live="polite"
    >
      <div className="auth-cards-stage" ref={deckRef}>
        {TESTIMONIAL_CARDS.map((card, index) => (
          <article
            key={card.name}
            className={`auth-tcard${index === activeIndex ? " is-active" : ""}`}
            style={getCardStyle(index)}
            onClick={() => {
              if (index !== activeIndex) {
                setActiveIndex(index);
                if (!reduceMotion) restartAutoplay();
              }
            }}
          >
            <div className="auth-tcard-stars" aria-label={`${card.rating ?? 5} out of 5 stars`}>
              {Array.from({ length: card.rating ?? 5 }).map((_, starIndex) => (
                <FaStar key={starIndex} size={13} />
              ))}
            </div>
            <p className="auth-tcard-quote">{card.quote}</p>
            <div className="auth-tcard-author">
              <span className="auth-tcard-avatar" aria-hidden="true">
                {card.initials}
              </span>
              <span className="auth-tcard-meta">
                <strong>{card.name}</strong>
                <small>{card.designation}</small>
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
