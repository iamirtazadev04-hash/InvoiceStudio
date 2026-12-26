"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import "./landing-xd.css";
import { initLanding, type InvoiceData } from "./engine";
import { mainColor } from "./brand";
import SpeedTimer from "./SpeedTimer";
import FooterXD from "./FooterXD";
import HeroBits from "./HeroBits";
import InvoicePaper, { type InvoiceVariant } from "./InvoicePaper";

/*
 * Invoice XD landing page.
 *
 * React renders the markup and the invoices, Tailwind styles them. The carousel and scroll choreography
 * live in ./engine.ts and attach to the elements below by id; they report their state through
 * data-* attributes (data-theme, data-act, data-seen, data-live ...) which the classes here react to.
 *
 * Notes on the classes:
 *  - Sizes are written as multiples of --u / --w / --n (set on the .xd wrapper in landing-xd.css), so
 *    the layout scales with the viewport exactly like the original design.
 *  - `!` (important) on font / color utilities of <a> and <button> is deliberate: styles/landing.css
 *    still sets `a, button { color: inherit; font: inherit }` globally, unlayered, and would beat them.
 *  - Elements that the engine animates through `translate` use `[transform:...]` for their own
 *    positioning so the two never fight over the same property.
 */

const DISP = "font-(family-name:--display) font-normal tracking-[-.015em] leading-[.98]";
const MARK = "xd-mark block bg-current";
const VARIANTS: InvoiceVariant[] = ["sunset", "indigo", "lime", "rose", "teal"];
/* paper and accent colour of each design, for the "printing" sweep */
const COVERS = [["fdf8f1", "cc5530"], ["f6f7ff", "2a3b8f"], ["fafcf2", "56751a"], ["fff8f6", "8f4457"], ["f3fcfa", "1f7a70"]].map((pair) =>
  pair.map((hex) => `var(--c-${hex},#${hex})`),
);
const SVG_LINE = "fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round]";

export default function LandingPage() {
  const host = useRef<HTMLDivElement>(null);

  const [data, setData] = useState<InvoiceData>();
  const [cards, setCards] = useState<HTMLElement[]>([]);
  const [design, setDesign] = useState(0);
  const [logo, setLogo] = useState<string>();
  const [unlocked, setUnlocked] = useState(false); // the Gold prize: one saved PDF per browser
  const [gold, setGold] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists after mount
    if (localStorage.getItem("xd-gold") === "1") setUnlocked(true);
  }, []);

  useEffect(() => {
    host.current?.dispatchEvent(new CustomEvent("xd-gold", { detail: gold }));
  }, [gold]);

  // the engine reports the PDF that used up the prize
  useEffect(() => {
    const element = host.current;
    const spend = () => {
      localStorage.setItem("xd-gold", "used");
      setUnlocked(false);
      setGold(false);
    };
    element?.addEventListener("xd-gold-used", spend);
    return () => element?.removeEventListener("xd-gold-used", spend);
  }, []);

  const unlockGold = () => {
    if (localStorage.getItem("xd-gold") === "used") return false;
    localStorage.setItem("xd-gold", "1");
    setUnlocked(true);
    return true;
  };

  const applyLogo = (brand: { logo: string; color: string } | null) => {
    setLogo(brand?.logo);
    host.current?.dispatchEvent(new CustomEvent("xd-brand", { detail: brand }));
  };

  const pickLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file?.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => applyLogo({ logo: String(reader.result), color: mainColor(image) });
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!host.current) return;
    return initLanding(host.current, { onData: setData, onCards: setCards, onDesign: setDesign });
  }, []);

  return (
    <div
      id="xd"
      ref={host}
      className="xd group/xd bg-(--cream) font-(family-name:--body) text-(--ink) antialiased"
    >


      <SpeedTimer onWin={unlockGold} onUseGold={() => setGold(true)} />
      <canvas id="gl" aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-2 h-screen w-screen" />

      {/* the 3D invoices: engine.ts moves these ten elements */}
      <div id="stage" aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-2 h-screen w-screen overflow-hidden">
        {Array.from({ length: 10 }, (_, n) => (
          <div key={n} className="invisible absolute top-0 left-0 transform-3d">
            <div className="absolute inset-0 opacity-(--op) backface-hidden">
              <InvoicePaper variant={VARIANTS[n % 5]} {...data} paid className="h-full" />
              <i className="absolute inset-x-0 top-(--print) bottom-0 rounded-b-[6px] bg-(--cover) opacity-(--printing)" style={{ "--cover": COVERS[n % 5][0] } as CSSProperties} />
              <i className="absolute inset-x-0 top-(--print) h-0.5 bg-(--edge) opacity-(--printing)" style={{ "--edge": COVERS[n % 5][1] } as CSSProperties} />
            </div>
            <canvas className="absolute inset-0 h-full w-full rounded-md opacity-(--op) backface-hidden [transform:rotateY(180deg)]" />
          </div>
        ))}
      </div>
      {cards.map((holder, n) => createPortal(<InvoicePaper variant={VARIANTS[n]} {...data} />, holder, VARIANTS[n]))}

      {/* ---------- nav ---------- */}
      <header
        id="nav"
        className="group/nav [zoom:var(--z,1)] pointer-events-none fixed inset-x-0 top-0 z-65 flex h-[calc(58*var(--n))] min-h-[54px] items-center justify-between pr-[calc(37*var(--n))] pl-[calc(42*var(--n))] transition-colors duration-[400ms] *:pointer-events-auto before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:bottom-0 before:-z-1 before:border-b before:border-white/20 before:bg-[rgba(241,236,230,.24)] before:backdrop-blur-[16px] before:opacity-100 before:transition-[background-color,opacity] before:duration-[400ms] before:content-[''] data-[theme=dark]:text-(--cream) data-[theme=dark]:before:border-white/10 data-[theme=dark]:before:bg-[rgba(26,23,20,.28)] max-[819.98px]:h-[52px] max-[819.98px]:min-h-[52px] max-[819.98px]:pr-3.5 max-[819.98px]:pl-[18px]"
      >
        <a
          className="absolute top-1/2 left-[calc(42*var(--n))] flex -translate-y-1/2 items-center gap-2.5 whitespace-nowrap [font:400_26px/1_var(--display)]! max-[819.98px]:left-[18px]"
          href="/"
          aria-label="Invoice XD home"
        >
          <i className={`${MARK} h-[30px] w-[43px]`} />
          <span className="max-[359.98px]:hidden">Invoice XD</span>
        </a>

        <nav
          id="pill"
          aria-label="Main"
          className="absolute left-1/2 flex rounded-full border-[1.5px] border-white/85 bg-white/20 p-[5px] transition-[border-color,background-color] duration-[400ms] [transform:translateX(-50%)] group-data-[theme=dark]/nav:border-white/35 group-data-[theme=dark]/nav:bg-white/10 group-data-[theme=light]/nav:border-[rgba(28,25,22,.16)] group-data-[theme=light]/nav:bg-white/55 max-[819.98px]:fixed max-[819.98px]:top-auto max-[819.98px]:bottom-[calc(14px_+_env(safe-area-inset-bottom))] max-[819.98px]:border-white! max-[819.98px]:bg-white! max-[819.98px]:text-(--ink) max-[819.98px]:shadow-[0_10px_30px_-10px_rgba(40,28,20,.5)] [@media(max-height:480px)_and_(max-width:900px)]:top-[14px] [@media(max-height:480px)_and_(max-width:900px)]:bottom-auto"
        >
          <i className="hl absolute top-[5px] left-0 h-9 w-0 rounded-full bg-white transition-[left,width] duration-500 ease-(--ease) max-[819.98px]:bg-(--flav)" />
          {[
            ["#flavors", "Templates"],
            ["#inside", "Inside"],
            ["#shop", "Pick"],
            ["#range", "Create"],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="relative z-1 grid h-9 place-items-center rounded-full px-[17px] text-[14.5px]! font-medium! whitespace-nowrap data-[act]:font-semibold! data-[act]:text-(--ink)! max-[819.98px]:px-3.5 max-[359.98px]:px-2.5 max-[359.98px]:text-[13px]!"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-[9px]">
          <Link
            href="/login"
            className="grid h-[39px] place-items-center rounded-full border border-current px-5 text-[14.5px]! font-semibold! text-current transition-[transform,background-color,color] duration-250 ease-(--ease) hover:bg-white/15 hover:[transform:scale(1.05)] max-[819.98px]:px-3 max-[819.98px]:text-[13px]!"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="grid h-[39px] place-items-center rounded-full bg-(--ink) px-5 text-[14.5px]! font-semibold! text-white! transition-[transform,background-color,color] duration-250 ease-(--ease) group-data-[theme=dark]/nav:bg-(--gold) group-data-[theme=dark]/nav:text-(--ink)! hover:[transform:scale(1.05)] max-[819.98px]:px-3 max-[819.98px]:text-[13px]!"
          >
            Sign up
          </Link>
        </div>
      </header>

      <main>
        {/* ---------- 1 hero ---------- */}
        <section id="flavors" className="relative h-svh min-h-[300px] overflow-hidden bg-(--flav)">
          <div id="arc" className="arc absolute inset-0 cursor-grab touch-pan-y" />
          <HeroBits />
          <p
            id="title"
            aria-live="polite"
            className={`${DISP} pointer-events-none absolute inset-x-0 top-[calc(50%_+_260*var(--u))] z-60 text-center text-[calc(84*var(--u))] leading-[1.08] max-[819.98px]:top-auto max-[819.98px]:bottom-[calc(138px_+_env(safe-area-inset-bottom))] max-[819.98px]:text-[clamp(34px,11vw,60px)] [@media(max-height:480px)_and_(max-width:900px)]:top-auto [@media(max-height:480px)_and_(max-width:900px)]:bottom-[62px] [@media(max-height:480px)_and_(max-width:900px)]:text-[30px]`}
          />
          <form
            id="make"
            className="absolute top-[calc(50%_+_366*var(--u))] inset-x-0 z-60 mx-auto flex h-[clamp(48px,calc(52*var(--u)),52px)] origin-top [scale:var(--z,1)] w-[min(410px,calc(100vw_-_36px))] rounded-full border-2 border-[#3b2118] bg-white p-[5px] shadow-[0_12px_34px_-14px_rgba(40,28,20,.5)] max-[819.98px]:top-auto max-[819.98px]:bottom-[calc(78px_+_env(safe-area-inset-bottom))] [@media(max-height:480px)_and_(max-width:900px)]:top-auto [@media(max-height:480px)_and_(max-width:900px)]:bottom-2.5 [@media(max-height:480px)_and_(max-width:900px)]:h-11"
          >
            {logo ? (
              <button
                type="button"
                onClick={() => applyLogo(null)}
                aria-label="Remove logo"
                title="Remove logo"
                className="relative grid aspect-square h-full shrink-0 place-items-center rounded-[12px] border-2 border-[#d9cebd] bg-white p-1.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
                <img src={logo} alt="" className="h-full w-full rounded-[6px] object-contain" />
                <b className="absolute -top-1 -right-1 grid h-3 w-3 place-items-center rounded-full bg-(--ink) text-[8px] leading-none text-white">×</b>
              </button>
            ) : (
              <label className="flex h-full shrink-0 cursor-pointer items-center rounded-full border border-dashed border-[#a8906b] px-3 text-[13px] font-semibold whitespace-nowrap focus-within:outline-2">
                + Logo
                <input type="file" accept="image/*" onChange={pickLogo} className="sr-only" />
              </label>
            )}
            <input
              id="biz"
              type="text"
              maxLength={32}
              autoComplete="off"
              placeholder="Your business name"
              aria-label="Your business name"
              className="min-w-0 flex-1 border-0 bg-transparent px-2 text-center text-base font-medium text-[#3b2118] outline-0! placeholder:text-[#3b2118] placeholder:opacity-100"
            />
            <button
              type="submit"
              className="rounded-full bg-(--ink) px-[22px] text-[15px]! font-semibold! whitespace-nowrap text-white! transition-transform duration-250 ease-(--ease) hover:[transform:scale(1.04)]"
            >
              Make mine
            </button>
          </form>
          <div
            id="count"
            aria-hidden="true"
            className={`${DISP} pointer-events-none absolute top-[calc(50%_+_214*var(--u))] right-[max(24px,calc(50%_-_692*var(--u)))] z-3 text-[calc(180*var(--u))] leading-none text-transparent [-webkit-text-stroke:1.5px_rgba(255,255,255,.95)] max-[819.98px]:top-auto max-[819.98px]:right-auto max-[819.98px]:bottom-[calc(208px_+_env(safe-area-inset-bottom))] max-[819.98px]:left-[18px] max-[819.98px]:text-[54px] [@media(max-height:699px)_and_(max-width:819.98px)]:hidden [@media(max-height:480px)_and_(max-width:900px)]:hidden`}
          >
            01
          </div>
        </section>

        {/* ---------- 2 inside: the pinned section ---------- */}
        <section id="inside" aria-label="Inside every invoice" className="h-[480vh] bg-(--flav)">
          <div className="sticky top-0 h-svh overflow-hidden">
            <div id="dark" className="absolute inset-0 bg-[#1a0f08] opacity-0" />
            <div className="[--out:max(0px,calc((100vw/var(--k,1)_-_1440px)/2))] absolute top-1/2 left-1/2 h-[900px] w-[1440px] [transform:translate(-50%,-50%)_scale(var(--k,1))] max-[819.98px]:h-[780px] max-[819.98px]:w-[390px]">
              <div
                id="num"
                aria-hidden="true"
                className={`${DISP} absolute top-[235px] right-[calc(40px_-_var(--out))] whitespace-nowrap text-[330px] leading-none text-transparent [-webkit-text-stroke:1.8px_rgba(255,255,255,.95)] max-[819.98px]:hidden`}
              >
                01
              </div>
              <div
                id="inBar"
                className="absolute top-[126px] left-[545px] h-[625px] w-[442px] max-[819.98px]:top-[262px] max-[819.98px]:left-[72px] max-[819.98px]:h-[348px] max-[819.98px]:w-[246px]"
              />
            </div>
          </div>
        </section>

        <div id="inFront" className="pointer-events-none invisible fixed top-0 left-0 z-3 h-svh w-screen overflow-hidden">
          <div
            id="fr"
            className="[--out:max(0px,calc((100vw/var(--k,1)_-_1440px)/2))] absolute top-1/2 left-1/2 h-[900px] w-[1440px] [transform:translate(-50%,-50%)_scale(var(--k,1))] max-[819.98px]:h-[780px] max-[819.98px]:w-[390px]"
          >
            <h2
              id="head"
              className={`${DISP} absolute top-[262px] left-[calc(52px_-_var(--out))] text-[80px] leading-[1.04] whitespace-nowrap text-(--ink) max-[819.98px]:top-[86px] max-[819.98px]:left-[22px] max-[819.98px]:text-[44px]`}
            />
            <p
              id="cap"
              className="absolute top-[452px] left-[calc(54px_-_var(--out))] w-[380px] text-[21px] leading-[1.45] font-medium max-[819.98px]:top-[184px] max-[819.98px]:right-[22px] max-[819.98px]:left-[22px] max-[819.98px]:w-auto max-[819.98px]:text-[16.5px]"
            />
            <div
              id="icons"
              className="absolute top-[556px] left-[calc(52px_-_var(--out))] flex gap-2.5 max-[819.98px]:top-[650px] max-[819.98px]:right-0 max-[819.98px]:left-0 max-[819.98px]:justify-center [@media(max-height:620px)_and_(max-width:819.98px)]:top-[616px]"
            >
              {[
                ["Type it once", "M4 20h4L19 9l-4-4L4 16zM13 7l4 4"],
                ["The facts", "M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"],
                ["Send it", "M3 11 21 3l-7 18-3-8z"],
                ["Your template", "m5 12.5 4.5 4.5L19 7"],
              ].map(([label, d]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  className="grid h-[62px] w-[62px] place-items-center rounded-full border-[1.6px] border-(--ink) [transition:background_.4s,color_.4s,transform_.3s_var(--ease)] hover:[transform:scale(1.07)] data-[act]:bg-(--ink) data-[act]:text-white! max-[819.98px]:h-[50px] max-[819.98px]:w-[50px]"
                >
                  <svg viewBox="0 0 24 24" className={`h-[26px] w-[26px] stroke-[1.7] ${SVG_LINE} max-[819.98px]:h-[22px] max-[819.98px]:w-[22px]`}>
                    <path d={d} />
                  </svg>
                </button>
              ))}
            </div>
          </div>
          <div id="storm" aria-hidden="true" />
        </div>

        {/* ---------- 3 shop ---------- */}
        <section
          id="shop"
          className="group/shop relative bg-(--cream) px-[calc(39*var(--w))] pt-[calc(104*var(--w))] pb-[calc(84*var(--w))] max-[819.98px]:px-0 max-[819.98px]:pt-[84px] max-[819.98px]:pb-[60px]"
        >
          <h2
            className={`${DISP} text-[calc(92*var(--w))] max-[819.98px]:px-5 max-[819.98px]:text-[clamp(44px,14.5vw,66px)]`}
          >
            <span className="-mb-[.12em] block overflow-hidden pb-[.12em]">
              <b className="inline-block [transform:translateY(112%)] font-normal transition-transform duration-1000 ease-(--ease) group-data-[seen]/shop:[transform:none]">
                Grab
              </b>
            </span>
            <span className="-mb-[.12em] block overflow-hidden pb-[.12em]">
              <b className="inline-block [transform:translateY(112%)] font-normal transition-transform delay-80 duration-1000 ease-(--ease) group-data-[seen]/shop:[transform:none]">
                a template
              </b>
            </span>
          </h2>
          <p className="absolute top-[calc(150*var(--w))] right-[calc(42*var(--w))] w-[calc(330*var(--w))] text-[max(15px,calc(18*var(--w)))] leading-[1.45] font-medium max-[819.98px]:static max-[819.98px]:w-auto max-[819.98px]:px-5 max-[819.98px]:pt-[18px] max-[819.98px]:pb-0 max-[819.98px]:text-base">
            Five favourites from a gallery of eighteen. Same details, a different suit. Tap one to wear it.
          </p>
          <div
            id="cards"
            className="mt-[calc(34*var(--w))] grid grid-cols-5 gap-[calc(18*var(--w))] max-[819.98px]:mt-[18px] max-[819.98px]:flex max-[819.98px]:snap-x max-[819.98px]:snap-mandatory max-[819.98px]:gap-3.5 max-[819.98px]:overflow-x-auto max-[819.98px]:px-[16vw] max-[819.98px]:pt-1.5 max-[819.98px]:pb-[26px] max-[819.98px]:[scrollbar-width:none] max-[819.98px]:[&::-webkit-scrollbar]:hidden"
          />
        </section>

        {/* ---------- 4 maker ---------- */}
        <section
          id="range"
          className="group/range relative grid min-h-svh grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-center gap-[calc(56*var(--w))] overflow-hidden bg-(--dark) px-[calc(50*var(--w))] pt-24 pb-5 text-(--cream) max-[819.98px]:block max-[819.98px]:px-3.5 max-[819.98px]:pt-[84px] max-[819.98px]:pb-[100px]"
        >
          <div className="relative z-1">
            <h2
              className={`${DISP} mb-[calc(20*var(--w))] text-[calc(60*var(--w))] max-[819.98px]:mx-1.5 max-[819.98px]:mb-5 max-[819.98px]:text-[clamp(28px,10vw,54px)]`}
            >
              <span className="-mb-[.12em] block overflow-hidden pb-[.12em]">
                <b className="inline-block [transform:translateY(112%)] font-normal transition-transform duration-1000 ease-(--ease) group-data-[seen]/range:[transform:none]">
                  Now make it yours
                </b>
              </span>
            </h2>
            <form
              id="form"
              autoComplete="off"
              className="form flex flex-col gap-3 rounded-3xl bg-(--cream) px-6 pt-5 pb-[22px] text-(--ink) opacity-0 [transition:opacity_.8s_.15s,translate_1s_.15s_var(--ease)] [translate:0_60px] group-data-[seen]/range:opacity-100 group-data-[seen]/range:[translate:0_0] max-[819.98px]:px-[15px] max-[819.98px]:pt-[18px] max-[819.98px]:pb-5"
            >
              <h3
                className={`${DISP} -mx-6 -mt-5 mb-1 rounded-t-3xl bg-(--theme,#2a3b8f) px-6 py-4 text-center text-[clamp(20px,2vw,28px)] leading-tight text-white transition-colors duration-500 max-[819.98px]:-mx-[15px] max-[819.98px]:-mt-[18px]`}
              >
                Create your invoice
              </h3>
              <div id="sw" role="group" aria-label="Template" className="flex gap-[9px]" />
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[13.5px] text-(--muted)">
                  Your business
                  <input
                    id="fz"
                    maxLength={32}
                    placeholder="Northline Studio"
                    className="mt-[5px] h-[42px] w-full rounded-[11px] border border-[#d9cebd] bg-white px-3 text-[15.5px] font-medium text-(--ink) max-[819.98px]:text-base"
                  />
                </label>
                <label className="block text-[13.5px] text-(--muted)">
                  Client
                  <input
                    id="fc"
                    maxLength={34}
                    className="mt-[5px] h-[42px] w-full rounded-[11px] border border-[#d9cebd] bg-white px-3 text-[15.5px] font-medium text-(--ink) max-[819.98px]:text-base"
                  />
                </label>
              </div>
              <div>
                <div className="block text-[13.5px] text-(--muted)">What you did, how many, price each</div>
                <div id="items" />
              </div>
              <button
                id="add"
                type="button"
                className="h-[38px] self-start rounded-[11px] border-[1.5px] border-dashed border-[#b9a688] px-[15px] text-[14.5px]! font-semibold! hover:bg-white disabled:cursor-default disabled:opacity-45"
              >
                Add a line
              </button>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[13.5px] text-(--muted)">
                  Currency
                  <select
                    id="fcur"
                    className="mt-[5px] h-[42px] w-full rounded-[11px] border border-[#d9cebd] bg-white px-3 text-[15.5px] font-medium text-(--ink) max-[819.98px]:text-base"
                  >
                    <option>USD</option>
                    <option>PKR</option>
                    <option>EUR</option>
                    <option>GBP</option>
                    <option>AED</option>
                    <option>INR</option>
                  </select>
                </label>
                <label className="block text-[13.5px] text-(--muted)">
                  Tax %
                  <input
                    id="ftax"
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    inputMode="decimal"
                    className="mt-[5px] h-[42px] w-full rounded-[11px] border border-[#d9cebd] bg-white px-3 text-[15.5px] font-medium text-(--ink) max-[819.98px]:text-base"
                  />
                </label>
              </div>
            </form>
          </div>

          <div className="relative flex flex-col items-center gap-5 max-[819.98px]:mt-[34px] max-[819.98px]:mb-[30px]">
            <div className="pointer-events-none absolute top-[44%] left-1/2 aspect-square w-[170%] animate-[xd-breathe_4s_ease-in-out_infinite_alternate] bg-[radial-gradient(closest-side,var(--flav),transparent)] opacity-50 [transform:translate(-50%,-50%)]" />
            <div
              id="sheet"
              className="group/sheet relative aspect-[400/566] h-[min(66svh,calc(640*var(--w)))] max-[819.98px]:h-auto max-[819.98px]:w-[min(86%,360px)]"
            >
              <div
                id="live"
                className="block h-full w-full overflow-hidden rounded-md shadow-[0_30px_60px_-20px_rgba(0,0,0,.6)] group-data-[wait]/sheet:invisible"
              >
                <InvoicePaper variant={gold ? "gold" : VARIANTS[design]} {...data} />
              </div>
            </div>
            {unlocked && (
              <button
                type="button"
                aria-pressed={gold}
                onClick={() => setGold((on) => !on)}
                className="relative rounded-full border-[1.5px]! border-[#d9b64a]! px-5 py-2 text-[14px]! font-semibold! text-[#f3d98b]! aria-pressed:bg-[#d9b64a]! aria-pressed:text-[#17130a]!"
              >
                ★ Gold template {gold ? "on" : "off"}
              </button>
            )}
            <div className="relative flex w-full max-w-[480px] gap-2.5">
              <button
                id="pdf"
                type="button"
                className="grid h-[52px] flex-[1.25] place-items-center rounded-full bg-(--cream) text-[15.5px]! font-semibold! text-(--ink)! [transition:transform_.25s_var(--ease),background_.3s] hover:[transform:translateY(-2px)] max-[819.98px]:text-[15px]!"
              >
                Save PDF
              </button>
              <a
                id="wa"
                target="_blank"
                rel="noopener"
                className="grid h-[52px] flex-1 place-items-center rounded-full border-[1.5px] border-[rgba(241,236,230,.55)] text-[15.5px]! font-semibold! [transition:transform_.25s_var(--ease),background_.3s] hover:bg-white/12 hover:[transform:translateY(-2px)] max-[819.98px]:text-[15px]!"
              >
                WhatsApp
              </a>
              <a
                id="mail"
                className="grid h-[52px] flex-1 place-items-center rounded-full border-[1.5px] border-[rgba(241,236,230,.55)] text-[15.5px]! font-semibold! [transition:transform_.25s_var(--ease),background_.3s] hover:bg-white/12 hover:[transform:translateY(-2px)] max-[819.98px]:text-[15px]!"
              >
                Email
              </a>
            </div>
          </div>

          <FooterXD />
        </section>
      </main>
      <div id="print" className="hidden" />
    </div>
  );
}
