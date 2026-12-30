import { Setting } from 'obsidian'
import type BibleReferencePlugin from '../main'

/** Settings for reading and linking a Bible stored in the vault. */
export const setUpLocalBibleOptions = (
  containerEl: HTMLElement,
  plugin: BibleReferencePlugin
): void => {
  new Setting(containerEl)
    .setName('Local Bible folder')
    .setDesc(
      'Vault folder with one note per chapter, such as "Bible/ESV". Used by the local version and local links.'
    )
    .addText((text) =>
      text
        .setPlaceholder('Bible/ESV')
        .setValue(plugin.settings.localBibleFolder ?? '')
        .onChange(async (value) => {
          plugin.settings.localBibleFolder = value.trim()
          await plugin.saveSettings()
        })
    )

  new Setting(containerEl)
    .setName('Local Bible translation')
    .setDesc(
      'The name shown after references, such as "ESV". Online link sources also use it as the version.'
    )
    .addText((text) =>
      text
        .setValue(plugin.settings.localBibleLabel ?? '')
        .onChange(async (value) => {
          plugin.settings.localBibleLabel = value.trim()
          await plugin.saveSettings()
        })
    )

  new Setting(containerEl)
    .setName('Invisible verse links')
    .setDesc(
      'With local links, also link every other verse in the reference. These links only show in source mode.'
    )
    .addToggle((toggle) =>
      toggle
        .setValue(!!plugin.settings.localInvisibleLinks)
        .onChange(async (value) => {
          plugin.settings.localInvisibleLinks = value
          await plugin.saveSettings()
        })
    )
}
