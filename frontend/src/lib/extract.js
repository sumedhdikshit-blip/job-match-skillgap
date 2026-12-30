// Reads PDF and Word files inside the browser, so the file is never uploaded
const MAX_SIZE = 5 * 1024 * 1024
// a resume is a few pages; these stop a crafted file from freezing the page
const MAX_PAGES = 30
const MAX_TEXT = 100000
// the first bytes must agree with the file name ("%PDF" for PDF, "PK" for Word)
const TYPES = { '.pdf': '%PDF', '.docx': 'PK' }

async function readPdf(data) {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data })
  const pdf = await task.promise
  const pages = []
  for (let number = 1; number <= Math.min(pdf.numPages, MAX_PAGES); number++) {
    const content = await (await pdf.getPage(number)).getTextContent()
    pages.push(content.items.map((item) => (item.str || '') + (item.hasEOL ? '\n' : '')).join(''))
  }
  await task.destroy()
  return pages.join('\n')
}

export async function extractText(file) {
  if (file.size > MAX_SIZE) throw new Error('File is too big. The limit is 5 MB.')
  const name = file.name.toLowerCase()
  const type = Object.keys(TYPES).find((ending) => name.endsWith(ending))
  if (!type) throw new Error('Only PDF and Word (.docx) files work')
  try {
    const buffer = await file.arrayBuffer()
    const start = new TextDecoder('latin1').decode(buffer.slice(0, 1024))
    if (type === '.pdf' ? !start.includes(TYPES[type]) : !start.startsWith(TYPES[type])) throw new Error('wrong content')
    if (type === '.docx') {
      const { default: mammoth } = await import('mammoth')
      return (await mammoth.extractRawText({ arrayBuffer: buffer })).value.slice(0, MAX_TEXT)
    }
    return (await readPdf(buffer)).slice(0, MAX_TEXT)
  } catch {
    throw new Error('Could not read this file')
  }
}
