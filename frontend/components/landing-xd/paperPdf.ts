/*
 * The PDF is drawn from the very <svg> on screen (InvoicePaper), so it looks exactly like the preview.
 * The sheet is painted at 300 dpi onto an A4 page, to be downloaded or shared as a file.
 */

const STYLES = [
  "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity", "stop-color", "stop-opacity",
  "font-family", "font-size", "font-weight", "letter-spacing", "text-anchor", "text-transform",
  "clip-path", "transform", "translate", "rotate", "scale", "transform-origin", "transform-box",
];
const FONTS = [
  ["Aclonica", "400", "/landing-xd/fonts/aclonica.woff2"],
  ["Archivo", "400 700", "/landing-xd/fonts/archivo.woff2"],
];

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

let faces: Promise<string> | undefined;
const fontFaces = () =>
  (faces ??= Promise.all(
    FONTS.map(async ([family, weight, url]) => {
      const font = await asDataUrl(await (await fetch(url)).blob());
      return `@font-face{font-family:${family};font-weight:${weight};src:url(${font}) format("woff2")}`;
    }),
  ).then((all) => all.join("")));

/* a picture of an SVG cannot reach the page's stylesheets or fonts, so both travel inside it */
async function selfContained(svg: SVGSVGElement, width: number, height: number) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = svg.querySelectorAll("*");
  copy.querySelectorAll("*").forEach((node, i) => {
    const style = getComputedStyle(from[i]);
    for (const name of STYLES) (node as SVGElement).style.setProperty(name, style.getPropertyValue(name));
  });
  copy.removeAttribute("class");
  copy.removeAttribute("style");
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(height));
  copy.setAttribute("preserveAspectRatio", "none");
  copy.querySelector("clipPath rect")?.setAttribute("rx", "0"); // paper has no rounded corners

  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = await fontFaces();
  copy.prepend(style);
  return new XMLSerializer().serializeToString(copy);
}

const safeName = (filename: string) => filename.replace(/[\\/:*?"<>|]+/g, "-");

async function paperPdf(svg: SVGSVGElement) {
  const width = 2480;
  const height = 3508;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await selfContained(svg, width, height))}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 210, 297);
  // the sheet is a picture, so the pay button gets a real link laid over it
  const button = svg.querySelector<SVGGElement>("[data-pay]");
  if (button) {
    const box = button.getBBox();
    pdf.link((box.x * 210) / 400, (box.y * 297) / 566, (box.width * 210) / 400, (box.height * 297) / 566, { url: button.dataset.pay! });
  }
  return pdf;
}

export async function downloadPaperPdf(svg: SVGSVGElement, filename: string): Promise<void> {
  (await paperPdf(svg)).save(safeName(filename));
}

/* the PDF as a file, for the share sheet (WhatsApp, mail and the rest) */
export async function paperPdfFile(svg: SVGSVGElement, filename: string): Promise<File> {
  return new File([(await paperPdf(svg)).output("blob")], safeName(filename), { type: "application/pdf" });
}
