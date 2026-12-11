export async function readStatementText(file: File, extension: string): Promise<string> {
  if (extension !== "pdf") return file.text();

  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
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
      if (!text.trim()) throw new Error("A PDF page has no embedded text. Use a digital PDF, CSV or OFX export instead.");
      pages.push(text);
    }
    return pages.join("\n\n");
  } finally {
    await task.destroy();
  }
}
