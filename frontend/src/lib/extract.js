// Reads PDF and Word files inside the browser, so the file is never uploaded
const MAX_SIZE = 5 * 1024 * 1024
// a resume is a few pages; these stop a crafted file from freezing the page
const MAX_PAGES = 30
const MAX_TEXT = 100000
const MAX_UNPACKED = 50 * 1024 * 1024
// the first bytes must agree with the file name ("%PDF" for PDF, "PK" for Word)
const TYPES = { '.pdf': '%PDF', '.docx': 'PK' }

// a .docx is a zip file; its list of contents says how big each part is once unpacked
export function unpackedSize(buffer) {
  const zip = new DataView(buffer)
  // the list is found from a marker near the end of the file
  for (let end = zip.byteLength - 22; end >= Math.max(0, zip.byteLength - 65558); end--) {
    if (zip.getUint32(end, true) !== 0x06054b50) continue
    let at = zip.getUint32(end + 16, true)
    let total = 0
    for (let left = zip.getUint16(end + 10, true); left > 0; left--) {
      if (zip.getUint32(at, true) !== 0x02014b50) throw new Error('broken zip')
      total += zip.getUint32(at + 24, true)
      at += 46 + zip.getUint16(at + 28, true) + zip.getUint16(at + 30, true) + zip.getUint16(at + 32, true)
    }
    return total
  }
  throw new Error('not a zip')
}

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
      if (unpackedSize(buffer) > MAX_UNPACKED) throw new Error('unpacks too big')
      const { default: mammoth } = await import('mammoth')
      return (await mammoth.extractRawText({ arrayBuffer: buffer })).value.slice(0, MAX_TEXT)
    }
    return (await readPdf(buffer)).slice(0, MAX_TEXT)
  } catch {
    throw new Error('Could not read this file')
  }
}
