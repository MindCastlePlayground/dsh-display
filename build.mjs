import { readFileSync, writeFileSync } from 'node:fs'
import { createAlternates } from './src/alternates.js'
import { createDisplay } from './src/motion.js'
import { displayCSS } from './src/styles.js'
import { registerDisplay } from './src/client.js'
import { createCodeColor } from './src/code-color.js'
import { createSessionRail } from './src/session-rail.js'
import { createUpdateHeading, updateStrings } from './src/update-panel.js'

const read = file => readFileSync(new URL(file,import.meta.url),'utf8')
const write = (file,content) => writeFileSync(new URL(file,import.meta.url),content)
const font = 'InklineDuo-e2b9242ff255.woff2'
const pkg = JSON.parse(read('package.json'))
const icon = 'data:image/svg+xml;base64,' + Buffer.from(read('icon.svg').trim()).toString('base64')
const url = 'plugins/' + pkg.name + '/assets/' + font
const runtime = [createAlternates,createDisplay,displayCSS,createCodeColor,createSessionRail,createUpdateHeading].map(String).join('\n')
write('lib/client.js', `window.__ModuleLoader__.load({
  id: ${JSON.stringify(pkg.name)},
  factory(require) {
    const clientVersion = ${JSON.stringify(pkg.version)}
${runtime}
${registerDisplay}
    return registerDisplay(require('react'),createDisplay(createAlternates()),displayCSS,${JSON.stringify(read('src/settings.css'))},'${url}',createUpdateHeading,${JSON.stringify(updateStrings)},clientVersion,${JSON.stringify(icon)})
  },
})
`)
