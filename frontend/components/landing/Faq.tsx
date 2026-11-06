"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  revealItemVariants,
  revealVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const questions = [
  {
    question: "Is Invoice Studio really free?",
    answer:
      "Yes. Invoice Studio is built as a 100% free invoice engine. Create, customize, and send professional invoices without a subscription.",
  },
  {
    question: "Can I customize my invoice currency and tax rates?",
    answer:
      "Yes. Set the currency and tax details according to your billing needs. Your invoice totals update automatically as you enter the information.",
  },
  {
    question: "How does WhatsApp forwarding work?",
    answer:
      "Generate your invoice and choose WhatsApp when you're ready to send it. Invoice Studio creates a direct link to forward the invoice to your client.",
  },
  {
    question: "Can I send invoices by email?",
    answer:
      "You can dispatch your invoice directly through email. The invoice is prepared as a clean, professional PDF attachment. Simply enter the recipient details.",
  },
  {
    question: "Can I preview my invoice before sending it?",
    answer:
      "Yes. Review your invoice in a real-time A4 preview before forwarding it. Changes to your details and calculations are reflected as you edit.",
  },
  {
    question: "Can I choose different invoice templates?",
    answer:
      "Yes. Invoice Studio includes multiple professional invoice styles. Choose from options such as Nevon Executive, Modern Minimal, and Classic Corporate.",
  },
];

export default function Faq() {
  const [openItems, setOpenItems] = useState(() => new Set(questions.map((_, i) => i)));
  const reduceMotion = useReducedMotionPreference();

  function toggleQuestion(index: number) {
    setOpenItems((current) => {
      const next = new Set(current);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  return (
    <motion.section
      className="faq-section"
      id="faqs"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={revealVariants}
    >
      <motion.header className="faq-heading" variants={revealItemVariants}>
        <h2>
          Frequently Asked <span>Question</span>
        </h2>
        <p>
          Quick answers to the most common questions about creating,
          customizing, and sending invoices
          <br />
          with Invoice Studio.
        </p>
      </motion.header>
      <motion.div className="faq-grid" variants={staggerVariants}>
        {questions.map((item, index) => {
          const isOpen = openItems.has(index);
          const answerId = `invoice-studio-answer-${index}`;

          return (
            <motion.article
              className="faq-card"
              key={item.question}
              variants={revealItemVariants}
            >
              <img className="faq-glow" src="/figma/faq-glow.svg" alt="" />
              <button
                className="faq-question"
                type="button"
                aria-expanded={isOpen}
                aria-controls={answerId}
                onClick={() => toggleQuestion(index)}
              >
                <span>{item.question}</span>
                <span className={`faq-toggle${isOpen ? " is-open" : ""}`}>
                  <motion.img
                    src="/figma/faq-minus.svg"
                    width="16"
                    height="16"
                    alt=""
                    animate={{ rotate: isOpen ? 0 : 45 }}
                    transition={{ duration: reduceMotion ? 0 : 0.17 }}
                  />
                </span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    className="faq-answer-wrap"
                    id={answerId}
                    initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.21, ease: "easeOut" }}
                  >
                    <p className="faq-answer">{item.answer}</p>
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.img
                    className="faq-underline"
                    src={`/figma/faq-underline-${index === 0 ? "a" : "b"}.svg`}
                    width="201"
                    height="3"
                    alt=""
                    initial={reduceMotion ? false : { opacity: 0, scaleX: 0.7 }}
                    animate={{ opacity: 1, scaleX: 1 }}
                    exit={reduceMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.21 }}
                  />
                )}
              </AnimatePresence>
            </motion.article>
          );
        })}
      </motion.div>
    </motion.section>
  );
}
