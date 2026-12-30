import { App, TFile } from 'obsidian'
import { BibleReferencePluginSettings } from '../data/constants'
import { getBookIdFromBookName } from '../utils/bookNameReference'

export const LOCAL_VERSION_KEY = 'local'

let app: App | undefined

/** Give the local Bible access to the vault. Called once from `onload`. */
export const setLocalBibleApp = (value: App | undefined): void => {
  app = value
}

export const getLocalBibleApp = (): App | undefined => app

const bookIdOf = (name: string): number | undefined => {
  try {
    return getBookIdFromBookName(name.trim())
  } catch {
    return undefined
  }
}

/**
 * Find the note for a chapter: a file named "<book> <chapter>" inside the
 * configured folder. Books are compared by id, so "Psalm 1" and "Psalms 1"
 * both match.
 */
export const findChapterFile = (
  settings: Pick<BibleReferencePluginSettings, 'localBibleFolder'>,
  bookName: string,
  chapter: number
): TFile | undefined => {
  const bookId = bookIdOf(bookName)
  if (!app || !bookId) return undefined
  const folder = (settings.localBibleFolder ?? '').replace(/^\/+|\/+$/g, '')
  const prefix = folder ? `${folder}/` : ''

  return app.vault
    .getMarkdownFiles()
    .filter((file) => {
      if (!file.path.startsWith(prefix)) return false
      const match = /^(.*\S)\s+(\d+)$/.exec(file.basename)
      return (
        !!match && Number(match[2]) === chapter && bookIdOf(match[1]) === bookId
      )
    })
    .sort((a, b) => a.path.localeCompare(b.path))[0]
}

/** Wikilink to a chapter note or, with `verse`, to that verse's heading. */
export const localWikilink = (
  file: TFile,
  label: string,
  verse?: number,
  anchorPrefix = ''
): string => {
  const path = file.path.replace(/\.md$/, '')
  const anchor = verse ? `#${anchorPrefix}${verse}` : ''
  return `[[${path}${anchor}|${label}]]`
}

/** The translation name shown to readers, e.g. "ESV". */
export const versionLabel = (
  settings: Pick<BibleReferencePluginSettings, 'localBibleLabel'>,
  versionKey: string
): string =>
  (versionKey === LOCAL_VERSION_KEY && settings.localBibleLabel?.trim()) ||
  versionKey.toUpperCase()

/** Whether reference links should point at notes in the vault. */
export const usesLocalLinks = (
  settings: Pick<BibleReferencePluginSettings, 'sourceOfReference'>,
  versionKey: string
): boolean =>
  settings.sourceOfReference === 'local' ||
  (settings.sourceOfReference === 'original' &&
    versionKey === LOCAL_VERSION_KEY)

/** Verse numbers a chapter note has, from Obsidian's heading index. */
export const verseNumbersIn = (file: TFile): number[] =>
  (app?.metadataCache.getFileCache(file)?.headings ?? [])
    .filter((h) => h.level === 6 && /^\d+$/.test(h.heading.trim()))
    .map((h) => Number(h.heading))
