/**
 * Parse a chapter note where each verse sits under a level 6 heading holding
 * its number (`###### 1`). Returns verse number -> text on a single line.
 */
export const parseChapter = (markdown: string): Map<number, string> => {
  const source = markdown
    .replace(/\r\n?/g, '\n')
    .replace(/^---\n[\s\S]*?\n---\n/, '') // frontmatter
    .replace(/%%[\s\S]*?%%/g, '') // Obsidian comments

  const verses = new Map<number, string>()
  let current: number | undefined
  let lines: string[] = []

  const flush = () => {
    if (current === undefined) return
    // one line per verse: poetry line breaks are layout for the note itself
    const text = lines
      .join('\n')
      .replace(/<br\s*\/?>|\\$/gm, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (text) verses.set(current, text)
    lines = []
  }

  for (const line of source.split('\n')) {
    const heading = /^###### +(\d+)\s*$/.exec(line)
    if (heading) {
      flush()
      current = Number(heading[1])
      continue
    }
    if (current === undefined) continue
    // a horizontal rule starts the footer (navigation links)
    if (/^\s*(\*\*\*|---|___)\s*$/.test(line)) break
    // section headings and footnote definitions are not verse text
    if (/^#{1,6} /.test(line) || /^\[\^[^\]]+\]:/.test(line)) continue
    lines.push(
      line
        .replace(/<\/?span\b[^>]*>/g, '') // span tags; their words stay
        .replace(/\[\^[^\]]+\]/g, '') // footnote markers
        .replace(/(^|\s)\^[\w-]+\s*$/, '') // block ids
    )
  }
  flush()
  return verses
}
