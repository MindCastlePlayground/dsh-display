import { createDisplay } from './src/motion.js'
import { createAlternates } from './src/alternates.js'
import { registerUpdater } from './src/updater/host.js'

export const name = 'dsh-inkmotion'

// Run before the client module graph, alongside the native boot page.
export function apply(ctx) {
  registerUpdater(ctx)
  ctx.on('webserver/index-inject', table => {
    table.push(
      { kind: 'html', placement: 'body', html: '<canvas id="dsp-boot" aria-hidden="true" hidden></canvas>' },
      { kind: 'script', placement: 'body', text: `(${createDisplay})((${createAlternates})()).boot()` },
    )
  })
}
