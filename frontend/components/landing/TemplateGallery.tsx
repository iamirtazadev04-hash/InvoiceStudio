"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  revealItemVariants,
  revealVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

export default function TemplateGallery() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="templates-section"
      id="template-gallery"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={revealVariants}
    >
      <motion.h2 variants={revealItemVariants}>
        Template Gallery <span>Showcase</span>
      </motion.h2>
      <motion.div className="templates-grid" variants={staggerVariants}>
        <motion.div variants={revealItemVariants}>
          <Link
            className="template-card template-card-link template-card-featured"
            href="/templates"
            aria-label="Browse the Executive invoice template"
          >
            <div className="template-paper executive-paper" aria-hidden="true">
              <img
                className="executive-header"
                src="/figma/template-executive-header.svg"
                width="370"
                height="53"
                alt=""
              />
              <span className="executive-company">Your Company</span>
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
                  <small>ISSUED DATE</small>
                  <strong>Oct 24, 2026</strong>
                </span>
                <span>
                  <small>PAYMENT TERMS</small>
                  <strong>Net 30 Days</strong>
                </span>
              </div>
              <img
                className="executive-rule"
                src="/figma/template-executive-total-rule.svg"
                width="381"
                height="1"
                alt=""
              />
              <span className="executive-total-label">Total Amount Due</span>
              <strong className="executive-total">$3,500.00</strong>
            </div>
            <div className="template-caption">
              <strong>The Nevon Executive</strong>
              <span>ACTIVE TEMPLATE</span>
            </div>
          </Link>
        </motion.div>

        <motion.div variants={revealItemVariants}>
          <Link
            className="template-card template-card-link"
            href="/templates"
            aria-label="Browse the Modern Minimal invoice template"
          >
            <div className="template-paper modern-paper" aria-hidden="true">
              <img
                className="modern-mark"
                src="/figma/template-modern-mark.svg"
                width="24"
                height="24"
                alt=""
              />
              <span className="modern-company">MODERN STUDIO</span>
              <h3>
                Invoice <span>#84</span>
              </h3>
              <p>Design &amp; Development Sprint</p>
              <p>Milestone Plan</p>
              <div className="modern-balance">
                <span>DUE BALANCE</span>
                <strong>$3,500.00</strong>
              </div>
            </div>
            <div className="template-caption">
              <strong>Modern Minimal</strong>
              <span>TEMPLATE</span>
            </div>
          </Link>
        </motion.div>

        <motion.div variants={revealItemVariants}>
          <Link
            className="template-card template-card-link"
            href="/templates"
            aria-label="Browse the Classic Corporate invoice template"
          >
            <div className="template-paper corporate-paper" aria-hidden="true">
              <div className="corporate-header">
                <strong>ACME GLOBAL CORP</strong>
                <span>INV-2026-001</span>
              </div>
              <h3>Statement of Service</h3>
              <p className="corporate-subtitle">Professional corporate billing document</p>
              <div className="corporate-table">
                <div>
                  <span>DESCRIPTION</span>
                  <span>AMOUNT</span>
                </div>
                <div>
                  <span>Consulting Services</span>
                  <span>$1,000.00</span>
                </div>
                <div>
                  <span>System Integration</span>
                  <span>$1,500.00</span>
                </div>
                <img
                  src="/figma/template-corporate-divider.svg"
                  width="301"
                  height="1"
                  alt=""
                />
                <div className="corporate-total">
                  <strong>Total Due</strong>
                  <strong>$2,500.00</strong>
                </div>
              </div>
            </div>
            <div className="template-caption">
              <strong>Classic Corporate</strong>
              <span>TEMPLATE</span>
            </div>
          </Link>
        </motion.div>
      </motion.div>
    </motion.section>
  );
}
