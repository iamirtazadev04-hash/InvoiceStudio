"use client";

import { useEffect, useRef, useState } from "react";

/*
 * 60-second challenge. The first time the visitor goes to fill in the invoice (name box, logo or maker
 * form) a modal explains it; the clock starts only when they accept, and stops on Save PDF, WhatsApp or Email.
 */
const START = "#make, #form";
const FINISH = "#pdf, #wa, #mail";

export default function SpeedTimer({ onWin, onUseGold }: { onWin: () => boolean; onUseGold: () => void }) {
  const [startedAt, setStartedAt] = useState<number>();
  const [result, setResult] = useState<number>();
  const [granted, setGranted] = useState(false); // false once the Gold prize has been used up
  const [seconds, setSeconds] = useState(0);

  const dialog = useRef<HTMLDialogElement>(null);
  const asked = useRef(false);
  const from = useRef<HTMLElement>(null);

  useEffect(() => {
    const ask = (event: Event) => {
      const field = event.target as Element;
      if (asked.current || !field.matches("input, select") || !field.closest(START)) return;
      // the logo button opens the file picker first, so ask once a file has been chosen
      if (field.matches("[type=file]") !== (event.type === "change")) return;
      asked.current = true;
      from.current = field as HTMLElement;
      dialog.current?.showModal();
    };
    document.addEventListener("focusin", ask);
    document.addEventListener("change", ask);
    return () => {
      document.removeEventListener("focusin", ask);
      document.removeEventListener("change", ask);
    };
  }, []);

  useEffect(() => {
    if (!startedAt || result !== undefined) return;
    const elapsed = () => Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const tick = window.setInterval(() => setSeconds(elapsed()), 250);
    const finish = (event: Event) => {
      if ((event.target as Element).closest(FINISH)) setResult(elapsed());
    };
    document.addEventListener("click", finish, true);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("click", finish, true);
    };
  }, [startedAt, result]);

  // the prize opens after the send animation and the print window have had their turn
  const prize = useRef<HTMLDialogElement>(null);
  const win = useRef(onWin);
  useEffect(() => {
    win.current = onWin;
  });
  useEffect(() => {
    if (result === undefined) return;
    const open = window.setTimeout(() => {
      if (result <= 60) setGranted(win.current());
      prize.current?.showModal();
      prize.current?.querySelectorAll("i").forEach((piece, i) =>
        piece.animate(
          [
            { transform: "translateY(0) rotate(0deg)", opacity: 1 },
            { transform: `translate(${((i * 37) % 80) - 40}px, ${220 + ((i * 53) % 140)}px) rotate(${360 + i * 40}deg)`, opacity: 0 },
          ],
          { duration: 1400 + ((i * 97) % 900), delay: (i % 6) * 60, easing: "cubic-bezier(.2,.7,.4,1)", fill: "both" },
        ),
      );
    }, 3200);
    return () => window.clearTimeout(open);
  }, [result]);

  const restart = () => {
    asked.current = false;
    setStartedAt(undefined);
    setResult(undefined);
    setSeconds(0);
  };
  // once the dialog has closed, focus the field afresh so typing goes straight into it
  const resume = () =>
    window.setTimeout(() => {
      from.current?.blur();
      from.current?.focus({ preventScroll: true });
    });
  const done = result !== undefined;
  const late = (result ?? seconds) > 60;

  const modal = (
    <dialog
      ref={dialog}
      aria-labelledby="challenge-title"
      className="m-auto! w-[min(380px,calc(100vw_-_32px))] rounded-3xl bg-(--cream) p-7! text-center text-(--ink) shadow-2xl backdrop:bg-black/55"
    >
      <p className="text-[44px] leading-none">⏱</p>
      <h2 id="challenge-title" className="mt-3! text-[24px] font-bold">
        60-second challenge
      </h2>
      <p className="mt-2! text-[15.5px] leading-normal">
        Can you create an invoice in 60 seconds? The timer starts when you begin.
      </p>
      <form method="dialog" onSubmit={resume} className="mt-5! flex flex-col gap-2">
        <button
          onClick={() => setStartedAt(Date.now())}
          className="h-12 rounded-full bg-(--ink) text-[15.5px]! font-semibold! text-white!"
        >
          Start challenge
        </button>
        <button className="h-10 rounded-full text-[14.5px]! font-medium! text-(--muted)!">Not now</button>
      </form>
    </dialog>
  );

  const won = result !== undefined && result <= 60;
  const share = `https://wa.me/?text=${encodeURIComponent(`I created an invoice on Invoice XD in just ${result} seconds! ⚡ Try it yourself: ${typeof location === "undefined" ? "" : location.origin}`)}`;
  const reward = (
    <dialog
      ref={prize}
      aria-labelledby="prize-title"
      className="m-auto! w-[min(380px,calc(100vw_-_32px))] overflow-hidden rounded-3xl bg-(--cream) p-7! text-center text-(--ink) shadow-2xl backdrop:bg-black/60"
    >
      {won &&
        Array.from({ length: 30 }, (_, i) => (
          <i
            key={i}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 h-3 w-2 rounded-[2px]"
            style={{ left: `${(i * 33) % 100}%`, background: ["#d9b64a", "#f4a26c", "#98a5f2", "#c4df6c", "#eba0ae"][i % 5] }}
          />
        ))}
      {won ? (
        <>
          <div className="rounded-2xl bg-[#17130a] px-4 py-5 text-[#f3d98b]">
            <p className="text-[14px] font-semibold">⚡ Speed Invoicer</p>
            <h2 id="prize-title" className="mt-1! text-[30px] font-bold">
              {result} seconds
            </h2>
          </div>
          <p className="mt-4! text-[15.5px] leading-normal">
            {granted ? "Congratulations! 🎉 You have unlocked the Gold template. You can use it for one PDF." : "Great time! 🎉 You have already used your Gold template."}
          </p>
        </>
      ) : (
        <>
          <h2 id="prize-title" className="text-[24px] font-bold">
            Try again
          </h2>
          <p className="mt-2! text-[15.5px] leading-normal">You took {result} seconds. Finish within 60 to win the Gold template.</p>
        </>
      )}
      <form method="dialog" className="mt-5! flex flex-col gap-2">
        {won ? (
          <>
            {granted && (
              <button onClick={onUseGold} className="h-12 rounded-full bg-[#d9b64a] text-[15.5px]! font-semibold! text-[#17130a]!">
                Use Gold template
              </button>
            )}
            <a
              href={share}
              target="_blank"
              rel="noreferrer"
              className="grid h-12 place-items-center rounded-full bg-(--ink) text-[15.5px]! font-semibold! text-white!"
            >
              Share on WhatsApp
            </a>
          </>
        ) : (
          <button onClick={restart} className="h-12 rounded-full bg-(--ink) text-[15.5px]! font-semibold! text-white!">
            Try again
          </button>
        )}
        <button className="h-10 rounded-full text-[14.5px]! font-medium! text-(--muted)!">Close</button>
      </form>
    </dialog>
  );

  // the dialog stays mounted while the timer appears, so its close event can hand focus back
  return (
    <>
      {modal}
      {reward}
      {startedAt && (
    <div
      role="status"
      aria-live={done ? "polite" : "off"}
      className={`fixed top-[calc(100px*var(--z,1))] right-4 z-80 flex items-center gap-2.5 rounded-full py-2 pr-2 pl-4 text-[15px] font-bold shadow-[0_12px_30px_-12px_rgba(40,28,20,.6)] [scale:var(--z,1)] origin-top-right max-[819.98px]:top-[72px] ${done ? "bg-(--ink) text-white" : "bg-white text-(--ink)"}`}
    >
      {done ? (
        <span>
          {late ? "" : "🎉 "}
          Created in {result} seconds!
        </span>
      ) : (
        <span className={`tabular-nums ${late ? "text-[#a3322a]" : ""}`}>⏱ {seconds}s / 60s</span>
      )}
      <button
        type="button"
        onClick={restart}
        aria-label="Reset timer"
        className="grid h-7 w-7 place-items-center rounded-full bg-black/10 text-[18px]! leading-none"
      >
        <span className={done ? "text-white" : "text-(--ink)"}>×</span>
      </button>
    </div>
      )}
    </>
  );
}
