// Reads PDF and Word files inside the browser, so the file is never uploaded
const MAX_SIZE = 5 * 1024 * 1024

async function readPdf(data) {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data })
  const pdf = await task.promise
  const pages = []
  for (let number = 1; number <= pdf.numPages; number++) {
    const content = await (await pdf.getPage(number)).getTextContent()
    pages.push(content.items.map((item) => (item.str || '') + (item.hasEOL ? '\n' : '')).join(''))
  }
  await task.destroy()
  return pages.join('\n')
}

export async function extractText(file) {
  if (file.size > MAX_SIZE) throw new Error('File is too big. The limit is 5 MB.')
  const name = file.name.toLowerCase()
  try {
    const buffer = await file.arrayBuffer()
    if (name.endsWith('.docx')) {
      const { default: mammoth } = await import('mammoth')
      return (await mammoth.extractRawText({ arrayBuffer: buffer })).value
    }
    return await readPdf(buffer)
  } catch {
    throw new Error('Could not read this file')
  }
}
