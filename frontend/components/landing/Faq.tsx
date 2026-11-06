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
    question: "Can I create an invoice without an account?",
    answer:
      "Yes. The public invoice builder opens without signing in. Your current draft stays in the browser tab and is not saved to an account.",
  },
  {
    question: "Do totals update as I edit?",
    answer:
      "Yes. Line totals, discount, tax, shipping, paid amount, and balance update from the same calculation engine used by the invoice builder.",
  },
  {
    question: "How do WhatsApp and email sharing work?",
    answer:
      "Each action opens a prefilled message draft in WhatsApp or your email app. Review the details and confirm sending in that app; Invoice Studio does not send the message for you.",
  },
  {
    question: "Can I share a PDF from my device?",
    answer:
      "Download the A4 PDF directly. On browsers and devices that support file sharing, the native share action can attach that PDF; other devices can share invoice details only.",
  },
];

export default function Faq() {
  const [openItems, setOpenItems] = useState(() => new Set([0]));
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
          Frequently Asked <span>Questions</span>
        </h2>
        <p>
          What stays local, how totals work, and what happens when you choose to share.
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
