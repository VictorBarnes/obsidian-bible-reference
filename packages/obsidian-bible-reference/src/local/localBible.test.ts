import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { BibleVerseFormat } from '../data/BibleVerseFormat'
import { BibleVerseNumberFormat } from '../data/BibleVerseNumberFormat'
import { BibleVerseReferenceLinkPosition } from '../data/BibleVerseReferenceLinkPosition'
import {
  BibleReferencePluginSettings,
  DEFAULT_SETTINGS,
  OutgoingLinkPositionEnum,
} from '../data/constants'
import { getSuggestionsFromQuery } from '../utils/getSuggestionsFromQuery'
import { isTranslationAllowed } from '../utils/offlineMode'
import { findChapterFile, setLocalBibleApp } from './localBible'
import { parseChapter } from './parseChapter'

const note = (verses: string[]) =>
  [
    '---',
    'cssclasses:',
    '  - bible',
    '---',
    '',
    '[[Genesis]] | [[Genesis 2]]',
    '***',
    '## A section title',
    '<span class="pb"></span>',
    ...verses.map((text, i) => `###### ${i + 1} \n\n${text}\n\n`),
    '***',
    '[[Genesis]] | [[Genesis 2]]',
  ].join('\n')

const files: Record<string, string> = {
  'The-Bible/Genesis/Genesis 1.md': note([
    'First.',
    '## Another title\n\nSecond.',
    '<span class="indent"></span>Line one,  \n<span class="indent"></span>line two.',
  ]),
  'The-Bible/Genesis/Genesis 2.md': note(['Next chapter.']),
  'The-Bible/Psalms/Psalms 1.md': note(['A psalm.']),
  'The-Bible/KJV/Genesis/Genesis 1.md': note(['Other translation.']),
}

const settings: BibleReferencePluginSettings = {
  ...DEFAULT_SETTINGS,
  bibleVersion: 'local',
  localBibleFolder: 'The-Bible',
  localBibleLabel: 'ESV',
  sourceOfReference: 'local',
}

const render = async (
  query: string,
  overrides: Partial<BibleReferencePluginSettings> = {}
) => {
  const [suggestion] = await getSuggestionsFromQuery(query, {
    ...settings,
    ...overrides,
  })
  return suggestion.allFormattedContent
}

beforeAll(() => {
  const list = Object.keys(files).map((path) => ({
    path,
    basename: path.split('/').pop()!.replace(/\.md$/, ''),
  }))
  setLocalBibleApp({
    metadataCache: {
      getFileCache: (file: { path: string }) => ({
        headings: [...parseChapter(files[file.path]).keys()].map((n) => ({
          level: 6,
          heading: String(n),
        })),
      }),
    },
    vault: {
      getMarkdownFiles: () => list,
      cachedRead: async (file: { path: string }) => files[file.path],
    },
  } as never)
})
afterAll(() => setLocalBibleApp(undefined))

describe('local Bible', () => {
  test('parses verses without headings, spans or footer', () => {
    const verses = parseChapter(files['The-Bible/Genesis/Genesis 1.md'])
    expect([...verses]).toEqual([
      [1, 'First.'],
      [2, 'Second.'],
      [3, 'Line one, line two.'],
    ])
  })

  test('removes every kind of line break', () => {
    const verses = parseChapter(
      '###### 1\n\nOne,<br>\ntwo,  \nthree,\\\nfour.<br/>'
    )
    expect(verses.get(1)).toBe('One, two, three, four.')
  })

  test('drops span tags but keeps the words inside', () => {
    const verses = parseChapter(
      '###### 1\n\nThe <span class="sc">Lord</span> said.'
    )
    expect(verses.get(1)).toBe('The Lord said.')
  })

  test('renders text and a verse link from the chosen folder', async () => {
    const output = await render('Gen 1:1-2')
    expect(output).toContain(
      '[[The-Bible/Genesis/Genesis 1#1|Genesis 1:1-2 - ESV]]'
    )
    expect(output).toContain('First.')
    expect(output).not.toContain('Other translation')
  })

  test('works with every layout setting', async () => {
    for (const verseFormatting of Object.values(BibleVerseFormat))
      for (const verseNumberFormatting of Object.values(BibleVerseNumberFormat))
        for (const referenceLinkPosition of Object.values(
          BibleVerseReferenceLinkPosition
        ))
          expect(
            await render('Gen 1:1-3', {
              verseFormatting,
              verseNumberFormatting,
              referenceLinkPosition,
            })
          ).toContain('Second.')
  })

  test('adds invisible links without fetching any text', async () => {
    const linkOnly = async (query: string) => {
      const [suggestion] = await getSuggestionsFromQuery(
        query,
        { ...settings, localInvisibleLinks: true },
        undefined,
        true
      )
      return suggestion.linkOnlyContent
    }
    const path = 'The-Bible/Genesis/Genesis'
    expect(await linkOnly('Gen 1:1,3')).toBe(
      `[[${path} 1#1|Genesis 1:1, 3 - ESV]][[${path} 1#3|]]`
    )
    expect(await linkOnly('Gen 1:2-2:1')).toEndWith(
      `[[${path} 1#3|]][[${path} 2#1|]]`
    )
  })

  test('reads across chapters', async () => {
    const output = await render('Gen 1:3-2:1')
    expect(output).toContain('line two.')
    expect(output).toContain('Next chapter.')
  })

  test('uses full paths for verse numbers and chapter backlinks', async () => {
    const output = await render('Gen 1:2', {
      internalLinkingFormat: '[[Book Chapter#Verse|Verse]]',
      chapterBacklinking: OutgoingLinkPositionEnum.Bottom,
    })
    expect(output).toContain('[[The-Bible/Genesis/Genesis 1#2|2]]')
    expect(output).toContain('[[The-Bible/Genesis/Genesis 1|Genesis 1]]')
  })

  test('matches Psalm to a Psalms note', () => {
    expect(findChapterFile(settings, 'Psalm', 1)?.path).toBe(
      'The-Bible/Psalms/Psalms 1.md'
    )
  })

  test('online link sources get the translation name, not "local"', async () => {
    const output = await render('Gen 1:1', {
      sourceOfReference: 'biblegateway',
    })
    expect(output).toContain('version=esv')
  })

  test('does not substitute other text for a missing note', async () => {
    const output = await render('Exodus 1:1')
    expect(output).not.toContain('Now these are')
  })

  test('is allowed in Offline Mode', () => {
    expect(isTranslationAllowed({ offlineMode: true }, 'local')).toBe(true)
  })
})
