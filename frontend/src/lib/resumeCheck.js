// Simple checks of how a resume is written. Plain rules, no AI, nothing leaves the browser.
// It does not guess whether a person or an AI wrote the text: such guesses are unreliable.
const SECTIONS = {
  Skills: /^\W*(technical |key |core )?skills\b/im,
  'Projects or experience': /^\W*(academic |personal |work )?(projects?|experience|internships?)\b/im,
  Education: /^\W*education\b|\b(b\.?\s?tech|bachelor|b\.?sc|bca|mca|m\.?tech|diploma|degree|university|cgpa)\b/im,
}
const WEAK_STARTS = ['responsible for', 'worked on', 'helped with', 'helped in', 'involved in', 'duties included', 'participated in', 'assisted with']
const BUZZWORDS = ['hardworking', 'hard working', 'team player', 'passionate', 'dynamic', 'detail-oriented', 'results-driven', 'self-motivated',
  'go-getter', 'synergy', 'leveraged', 'spearheaded', 'cutting-edge', 'seamless', 'delve', 'testament', 'tapestry', 'fast-paced']
const HEADING = /^\W*[\p{L} &]{3,30}:?\s*$/u

const LIST = /^\W*((technical |key )?skills|languages|tools|technologies|hobbies|interests|education|email|phone)\b[^:]{0,20}:/i
const words = (text) => text.split(/\s+/).filter(Boolean)
const found = (list, text) => list.filter((phrase) => new RegExp(`(?<![\\p{L}-])${phrase}(?![\\p{L}-])`, 'iu').test(text))
const short = (line) => (line.length > 90 ? `${line.slice(0, 90)}…` : line)

// returns [{ ok, title, tip, lines }]
export function checkResume(text) {
  const lines = text.split(/\r\n|\r|\n/).map((line) => line.trim()).filter(Boolean)
  const count = words(text).length
  const missing = Object.keys(SECTIONS).filter((name) => !SECTIONS[name].test(text))
  // lines that describe something the person did
  // the first line is the name, and lists such as "Skills: ..." are not descriptions
  const actions = lines.slice(1).filter((line) => words(line).length >= 6 && !HEADING.test(line) && !LIST.test(line) && !/@|https?:|github\.com/i.test(line))
  const numbered = actions.filter((line) => /\d/.test(line))
  const weak = found(WEAK_STARTS, text)
  const buzz = found(BUZZWORDS, text)
  const long = lines.flatMap((line) => line.split(/(?<=[.!?])\s+/)).filter((part) => words(part).length > 35)

  const check = (ok, good, bad, tip, examples = []) => ({ ok, title: ok ? good : bad, tip: ok ? '' : tip, lines: ok ? [] : examples.slice(0, 3).map(short) })
  return [
    check(!missing.length, 'Main sections are there', `Missing section: ${missing.join(', ')}`, 'Add a clear heading for each, so a reader finds it in seconds.'),
    check(/[\w.+-]+@[\w-]+\.[\w.-]+/.test(text), 'Email is there', 'No email address', 'Add an email so a recruiter can reply.'),
    check(/github\.com\/[\w-]+/i.test(text), 'GitHub link is there', 'No GitHub link', 'Add your GitHub profile link. It is how your skills get proven.'),
    check(count >= 80 && count <= 700, `Good length (${count} words)`, count < 80 ? `Very short (${count} words)` : `Very long (${count} words)`, count < 80 ? 'Add projects and what you did in them.' : 'Try to fit one page. Keep what matters for this job.'),
    check(!actions.length || numbered.length * 3 >= actions.length, 'Results are shown with numbers', `Only ${numbered.length} of ${actions.length} description lines have a number`, 'Add a true number where you can: users, records, pages, time saved.', actions.filter((line) => !/\d/.test(line))),
    check(!weak.length, 'Lines start strongly', `Weak phrases: ${weak.join(', ')}`, 'Start with what you did: built, wrote, fixed, organised.'),
    check(!buzz.length, 'No empty buzzwords', `Overused words: ${buzz.join(', ')}`, 'Replace them with something you actually did.'),
    check(!long.length, 'Sentences are easy to read', `${long.length} very long ${long.length === 1 ? 'sentence' : 'sentences'}`, 'Split them, one idea each.', long),
  ]
}
