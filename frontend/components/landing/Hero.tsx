"use client";

import { useRef } from "react";
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { usePointerTilt } from "../../animations/hooks/usePointerTilt";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";
import {
  heroStaggerVariants,
  revealItemVariants,
} from "../../animations/variants/landing";
import { DEFAULT_GALLERY_TEMPLATE_ID } from "../../lib/invoice/galleryTemplates";

function InvoiceCard({
  variant,
  delay,
  reduceMotion,
}: {
  variant: "light" | "cream";
  delay: number;
  reduceMotion: boolean;
}) {
  const { rotateX, rotateY, onPointerMove, onPointerLeave } = usePointerTilt(3);
  const invoice =
    variant === "cream"
      ? {
          brand: "INVOICE STUDIO",
          reference: "#INV-0082",
          tagline: "THE NEVON ECOSYSTEM",
          date: "02 Nov 2026",
          description: "UI Redesign",
          amount: "3,500",
        }
      : {
          brand: "INVOICE",
          reference: null,
          tagline: "THE NEVON",
          date: "09 Nov 2026",
          description: "Product",
          amount: "2,300",
        };

  return (
    <motion.div
      className={`hero-invoice hero-invoice-${variant}`}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 1000,
        animationDelay: `${-delay}s`,
        animationPlayState: reduceMotion ? "paused" : "running",
      }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className="hero-invoice-head">
        <strong>{invoice.brand}</strong>
        {invoice.reference && <span>{invoice.reference}</span>}
        <small>{invoice.tagline}</small>
      </div>
      <strong className="hero-invoice-title">Invoice</strong>
      <div className="hero-invoice-meta" suppressHydrationWarning>
        <span>
          <small>BILLED TO</small>
          <strong>Acme Corp.</strong>
        </span>
        <span>
          <small>DATE</small>
          <strong>{invoice.date}</strong>
        </span>
      </div>
      <div className="hero-invoice-line hero-invoice-column">
        <span>DESCRIPTION</span>
        <span>AMOUNT</span>
      </div>
      <div className="hero-invoice-line">
        <span>{invoice.description}</span>
        <strong>{invoice.amount}</strong>
      </div>
      <div className="hero-invoice-line">
        <span>Tax</span>
        <strong>Calculated</strong>
      </div>
      <div className="hero-invoice-total">
        <span>Total Due</span>
        <strong>{invoice.amount}</strong>
      </div>
    </motion.div>
  );
}

function DeliveryCard({
  type,
  delay,
  reduceMotion,
}: {
  type: "email" | "whatsapp";
  delay: number;
  reduceMotion: boolean;
}) {
  const isEmail = type === "email";

  return (
    <motion.div
      className={`hero-delivery hero-delivery-${type}`}
      style={{
        animationDelay: `${-delay}s`,
        animationPlayState: reduceMotion ? "paused" : "running",
      }}
    >
      <strong>Invoice delivery</strong>
      <div className="hero-delivery-detail">
        <span className="delivery-icon">
          {isEmail ? (
            <img src="/figma/email.svg" width="18" height="18" alt="" />
          ) : (
            <img src="/figma/whatsapp.svg" width="34" height="34" alt="" />
          )}
        </span>
        <span>
          <strong>{isEmail ? "Email dispatch" : "WhatsApp"}</strong>
          <small>{isEmail ? "PDF attached" : "Direct forwarding"}</small>
        </span>
      </div>
    </motion.div>
  );
}

export default function Hero() {
  const reduceMotion = useReducedMotionPreference();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const easedScrollProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.5,
  });
  const parallaxY = useTransform(
    easedScrollProgress,
    [0, 1],
    reduceMotion ? [0, 0] : [0, -28],
  );

  return (
    <section
      className="hero-section"
      id="top"
      aria-labelledby="hero-title"
      ref={heroRef}
    >
      <motion.img
        className="hero-grid"
        src="/figma/hero-grid.svg"
        width="1441"
        height="485"
        alt=""
        style={{ y: parallaxY }}
      />
      <div className="hero-composition">
        <motion.div
          className="hero-parallax-layer"
          // Vertical drift only: tilting this layer pushes the outer cards past
          // the navbar edges.
          style={{ y: parallaxY }}
          aria-hidden="true"
        >
          <DeliveryCard type="email" delay={0.25} reduceMotion={reduceMotion} />
          <InvoiceCard
            variant="cream"
            delay={0.4}
            reduceMotion={reduceMotion}
          />
          <InvoiceCard
            variant="light"
            delay={0.32}
            reduceMotion={reduceMotion}
          />
          <DeliveryCard type="whatsapp" delay={0.5} reduceMotion={reduceMotion} />
        </motion.div>

        <motion.div
          className="hero-copy"
          initial={false}
          animate="visible"
          variants={heroStaggerVariants}
        >
          <motion.h1 id="hero-title" variants={revealItemVariants}>
            <span className="gold">Free</span> Online Invoice
            <br />
            Maker. Create &amp; Send
            <br />
            in <span className="gold">Seconds.</span>
          </motion.h1>
          <motion.p variants={revealItemVariants}>
            Create flawless invoices in 60 seconds. Review every detail, then
            forward instantly through WhatsApp or email. Precision in the process.
            Polish in every document.
          </motion.p>
          <motion.div className="hero-buttons" variants={revealItemVariants}>
            <a
              className="button-gold hero-primary button-arrow"
              href={`/templates/${DEFAULT_GALLERY_TEMPLATE_ID}`}
            >
              <span>Create Your First Invoice Free</span>
              <img
                src="/figma/arrow-button.svg"
                width="24"
                height="24"
                alt=""
              />
            </a>
            <a className="hero-secondary button-arrow" href="/templates">
              <span>Templates</span>
              <img
                src="/figma/arrow-button.svg"
                width="18"
                height="18"
                alt=""
              />
            </a>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
