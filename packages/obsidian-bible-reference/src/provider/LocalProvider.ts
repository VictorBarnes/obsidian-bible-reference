import { Notice } from 'obsidian'
import { IVerse } from '../interfaces/IVerse'
import { IBibleVersion } from '../interfaces/IBibleVersion'
import { BibleReferencePluginSettings } from '../data/constants'
import { findChapterFile, getLocalBibleApp } from '../local/localBible'
import { parseChapter } from '../local/parseChapter'
import { BaseBibleAPIProvider } from './BaseBibleAPIProvider'

/**
 * Reads verses from chapter notes in the vault. Bypasses the verse cache so
 * that edits to the notes show up on the next lookup, and never falls back to
 * another translation.
 */
export class LocalProvider extends BaseBibleAPIProvider {
  public constructor(
    bibleVersion: IBibleVersion,
    private settings: BibleReferencePluginSettings
  ) {
    super(bibleVersion)
  }

  public async query(
    bookName: string,
    chapter: number,
    verse: number[]
  ): Promise<IVerse[]> {
    const file = findChapterFile(this.settings, bookName, chapter)
    const app = getLocalBibleApp()
    if (!file || !app) {
      new Notice(
        `Bible Reference - no local note found for ${bookName} ${chapter}`
      )
      return []
    }
    const chapterVerses = parseChapter(await app.vault.cachedRead(file))
    // [n] is one verse, [a, b] a range, [a, 999] runs to the end of chapter
    const start = verse[0]
    const end = verse[1] ?? start

    return [...chapterVerses]
      .filter(([number]) => number >= start && number <= end)
      .sort(([a], [b]) => a - b)
      .map(([number, text]) => ({
        book_name: bookName,
        chapter,
        verse: number,
        text,
      }))
  }

  protected buildRequestURL(): string {
    return ''
  }

  protected formatBibleVerses(): IVerse[] {
    return []
  }
}
