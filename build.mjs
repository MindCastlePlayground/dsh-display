import { readFileSync, writeFileSync } from 'node:fs'
import { createAlternates } from './src/alternates.js'
import { createDisplay } from './src/motion.js'
import { displayCSS } from './src/styles.js'
import { registerDisplay } from './src/client.js'

const read = file => readFileSync(new URL(file,import.meta.url),'utf8')
const write = (file,content) => writeFileSync(new URL(file,import.meta.url),content)
const font = 'InklineDuo-e2b9242ff255.woff2'
const url = 'plugins/dsh-display/assets/' + font
const runtime = [createAlternates,createDisplay,displayCSS].map(String).join('\n')
write('lib/client.js', `window.__ModuleLoader__.load({
  id: 'dsh-display',
  factory(require) {
${runtime}
${registerDisplay}
    return registerDisplay(require('react'),createDisplay(createAlternates()),displayCSS,${JSON.stringify(read('src/settings.css'))},'${url}')
  },
})
`)
