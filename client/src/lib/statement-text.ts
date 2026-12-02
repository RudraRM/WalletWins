export async function readStatementText(file: File, extension: string): Promise<string> {
  if (["csv", "ofx", "qfx"].includes(extension)) return file.text();

  if (extension !== "pdf") {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    try {
      return (await worker.recognize(file, { rotateAuto: true })).data.text;
    } finally {
      await worker.terminate();
    }
  }

  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
  let ocr: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | undefined;
  try {
    const document = await task.promise;
    if (document.numPages > 25) throw new Error("Split the PDF into files of 25 pages or fewer.");
    const pages: string[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      const rows: { y: number; cells: { x: number; text: string }[] }[] = [];
      for (const item of items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [, , , , x, y] = item.transform;
        let row = rows.find(candidate => Math.abs(candidate.y - y) <= 2);
        if (!row) {
          row = { y, cells: [] };
          rows.push(row);
        }
        row.cells.push({ x, text: item.str });
      }
      const text = rows.sort((a, b) => b.y - a.y)
        .map(row => row.cells.sort((a, b) => a.x - b.x).map(cell => cell.text).join(" "))
        .join("\n");
      if (text.trim().length >= 40) {
        pages.push(text);
        continue;
      }
      if (!ocr) ocr = await (await import("tesseract.js")).createWorker("eng");
      const viewport = page.getViewport({ scale: 2 });
      const canvas = window.document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      if (canvas.width * canvas.height > 16_000_000) throw new Error("The scanned PDF page is too large.");
      const canvasContext = canvas.getContext("2d");
      if (!canvasContext) throw new Error("Could not render the scanned page.");
      await page.render({ canvasContext, viewport }).promise;
      pages.push((await ocr.recognize(canvas, { rotateAuto: true })).data.text);
    }
    return pages.join("\n\n");
  } finally {
    await Promise.all([task.destroy(), ocr?.terminate()]);
  }
}
