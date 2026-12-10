import Link from "next/link";
import CurvedLensCarousel, {
  type LensSlide,
} from "@/components/ui/3d-curved-carousel";
import { SHOWCASE_TEMPLATES } from "../templates/a4TemplateMeta";

const TEMPLATE_SLIDES: LensSlide[] = SHOWCASE_TEMPLATES.map((tpl) => ({
  kicker: "A4 Invoice Template",
  title: tpl.name,
  caption: tpl.description,
  image: `/templates/a4/${tpl.id}.png`,
  alt: `${tpl.name} A4 invoice template preview`,
  href: `/create?template=${tpl.id}`,
  ctaLabel: "Use template",
}));

export default function TemplateGallery() {
  return (
    <section
      id="template-gallery"
      aria-labelledby="template-gallery-heading"
      className="mt-[80px] w-full scroll-mt-[112px] overflow-x-clip pb-6"
    >
      <div className="mx-auto w-[var(--page-width,calc(100%-48px))]">
        <h2
          id="template-gallery-heading"
          className="mb-2 text-center text-[clamp(32px,3.6vw,48px)] font-normal leading-[1.2] text-white [font-family:var(--display)]"
        >
          Template Gallery <span className="!text-[#d6c5a7]">Showcase</span>
        </h2>
      </div>
      <div className="mx-auto w-[var(--page-width,calc(100%-48px))] overflow-hidden">
        <CurvedLensCarousel
          slides={TEMPLATE_SLIDES}
          label="A4 Template Gallery"
          showTopBar={false}
          showCopy={false}
          bend={0.42}
          background="#171615"
          ink="#f2ede4"
          height="clamp(440px, 52svh, 520px)"
          autoPlay
          autoSpeed={0.22}
        />
      </div>

      <div className="mx-auto mt-1 flex w-[var(--page-width,calc(100%-48px))] justify-center px-6">
        <Link
          href="/templates"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[rgba(214,197,167,0.28)] bg-[#211f1c] px-6 py-2.5 text-[14px] !font-semibold !text-[#f2ede4] !no-underline transition-colors hover:border-[#d6c5a7] hover:!text-[#d6c5a7]"
        >
          <span>Browse all 32 templates</span>
          <span aria-hidden="true">&#8594;</span>
        </Link>
      </div>
    </section>
  );
}
