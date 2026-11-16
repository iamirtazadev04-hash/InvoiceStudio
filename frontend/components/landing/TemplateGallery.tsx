"use client";

import { motion } from "motion/react";
import Link from "next/link";
import {
  revealItemVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { usePointerTilt } from "../../animations/hooks/usePointerTilt";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const templates = [
  {
    name: "The Nevon Executive",
    status: "TEMPLATE",
    style: "executive",
    templateId: "executive",
  },
  {
    name: "Modern Minimal",
    status: "TEMPLATE",
    style: "modern",
    templateId: "minimal",
  },
  {
    name: "Classic Corporate",
    status: "TEMPLATE",
    style: "corporate",
    templateId: "classic",
  },
];

function ExecutiveTemplate() {
  return (
    <div className="template-paper executive-paper">
      <img
        className="executive-header"
        src="/figma/template-executive-header.svg"
        width="370"
        height="53"
        alt=""
      />
      <strong className="executive-company">Your Company</strong>
      <strong className="executive-title">Executive</strong>
      <span className="executive-subtitle">Retainer Invoice</span>
      <img
        className="executive-accent"
        src="/figma/template-executive-divider.svg"
        width="180"
        height="6"
        alt=""
      />
      <div className="executive-meta">
        <span>
          <small>ISSUE DATE</small>
          <strong>Oct 24, 2026</strong>
        </span>
        <span>
          <small>TERMS</small>
          <strong>Net 30 Days</strong>
        </span>
      </div>
      <img
        className="executive-rule"
        src="/figma/template-executive-total-rule.svg"
        width="381.021"
        height="1"
        alt=""
      />
      <span className="executive-total-label">Total Amount Due</span>
      <strong className="executive-total">$3,500.00</strong>
    </div>
  );
}

function ModernTemplate() {
  return (
    <div className="template-paper modern-paper">
      <img
        className="modern-mark"
        src="/figma/template-modern-mark.svg"
        width="24"
        height="24"
        alt=""
      />
      <strong className="modern-company">MODERN STUDIO</strong>
      <h3>
        Invoice <span>#84</span>
      </h3>
      <p>Design &amp; Development Sprint</p>
      <p>Milestone Phase II Completed</p>
      <div className="modern-balance">
        <span>Due Balance:</span>
        <strong>$3,500.00</strong>
      </div>
    </div>
  );
}

function CorporateTemplate() {
  return (
    <div className="template-paper corporate-paper">
      <div className="corporate-header">
        <strong>ACME GLOBAL CORP</strong>
        <span>INV-2026</span>
      </div>
      <h3>Statement of Service</h3>
      <p className="corporate-subtitle">Professional corporate billing document</p>
      <div className="corporate-table">
        <div>
          <strong>DESCRIPTION</strong>
          <strong>AMOUNT</strong>
        </div>
        <div>
          <span>Consulting Services</span>
          <strong>$1,000.00</strong>
        </div>
        <div>
          <span>System Integration</span>
          <strong>$1,500.00</strong>
        </div>
        <img
          src="/figma/template-corporate-divider.svg"
          width="301.002"
          height="1"
          alt=""
        />
        <div className="corporate-total">
          <strong>TOTAL DUE:</strong>
          <strong>$2,500.00</strong>
        </div>
      </div>
    </div>
  );
}

const previewComponents = {
  executive: ExecutiveTemplate,
  modern: ModernTemplate,
  corporate: CorporateTemplate,
};

type Template = (typeof templates)[number];

function TemplateCard({
  template,
  reduceMotion,
}: {
  template: Template;
  reduceMotion: boolean;
}) {
  const Preview =
    previewComponents[template.style as keyof typeof previewComponents];
  const { rotateX, rotateY, onPointerMove, onPointerLeave } = usePointerTilt(5);

  return (
    <Link
      className="template-card-link"
      href={`/create?template=${template.templateId}`}
      aria-label={`Use ${template.name} invoice template`}
    >
      <motion.article
        className={`template-card template-card-${template.style}`}
        variants={revealItemVariants}
        whileHover={reduceMotion ? undefined : { y: -5, zIndex: 1 }}
        whileTap={reduceMotion ? undefined : { scale: 0.99 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        style={{
          rotateX,
          rotateY,
          transformPerspective: 900,
        }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        <Preview />
        <div className="template-caption">
          <strong>{template.name}</strong>
          <span>{template.status}</span>
        </div>
      </motion.article>
    </Link>
  );
}

export default function TemplateGallery() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="templates-section"
      id="templates"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      variants={revealItemVariants}
    >
      <h2>
        Template Gallery <span>Showcase</span>
      </h2>
      <motion.div className="templates-grid" variants={staggerVariants}>
        {templates.map((template) => (
          <TemplateCard
            template={template}
            reduceMotion={reduceMotion}
            key={template.name}
          />
        ))}
      </motion.div>
    </motion.section>
  );
}
