/*
 * Save PDF without the print window: the visitor picks where to save (Chrome, Edge), then the sheet
 * in #print is captured into an A4 PDF. Browsers without a save dialog download it straight away.
 */

type SaveHandle = { createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }> };
type SavePicker = (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<SaveHandle>;

/** Resolves false when the visitor closes the save dialog. `draw` puts the sheet into `box`. */
export async function savePdf(box: HTMLElement, draw: () => void, filename: string): Promise<boolean> {
  const name = filename.replace(/[\\/:*?"<>|]+/g, "-");
  const picker = (window as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
  let handle: SaveHandle | undefined;
  if (picker) {
    try {
      // must be the first thing after the click, or the browser refuses to open the dialog
      handle = await picker.call(window, { suggestedName: name, types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }] });
    } catch (error) {
      if ((error as Error).name === "AbortError") return false;
    }
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  draw();
  // the same A4 sheet the print styles describe (210mm, --u .525mm), laid out off screen
  box.style.cssText = "display:block;position:fixed;left:-10000px;top:0;width:794px;height:1123px;--u:1.984px";
  try {
    await document.fonts.ready;
    await Promise.all(Array.from(box.querySelectorAll("img"), (image) => image.decode().catch(() => {})));
    const canvas = await html2canvas(box, { scale: 3, useCORS: true, backgroundColor: "#ffffff" });
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.98), "JPEG", 0, 0, 210, 297);
    if (handle) {
      const file = await handle.createWritable();
      await file.write(pdf.output("blob"));
      await file.close();
    } else {
      pdf.save(name);
    }
  } finally {
    box.style.cssText = "";
  }
  return true;
}
