export function displayCSS(s, fontUrl, alternates) {
  const extra = alternates.find(a=>a.id===s.mode)
  const mono = '"DSH Inkline", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", monospace'
  const text = '"Segoe UI Variable Text", "Segoe UI", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif'
  const ink = s.ink !== 'system'
  const loader = '[data-chat-running]:not([data-holding]) > span:last-child > span[aria-hidden="true"]:first-child'
  const effects = {
    glyph: 'background:linear-gradient(105deg,transparent 8%, currentColor 41% 61%,transparent 96%) 100% 0 / 245% 100%;mask:repeating-linear-gradient(0deg,transparent 0 13%,#000 13% 30%);animation:dsp-pass var(--dsp-cycle) linear infinite',
    gate: 'background:linear-gradient(currentColor 0 44%,transparent 44% 56%,currentColor 56%);mask:repeating-linear-gradient(90deg,#000 0 26%,transparent 26% 37%);animation:dsp-lock var(--dsp-cycle) cubic-bezier(.4,0,.22,1) infinite',
    caret: 'background:currentColor;clip-path:polygon(3% 18%,45% 39%,45% 57%,3% 78%,3% 58%,24% 48%,3% 38%,3% 18%,55% 60%,98% 60%,98% 78%,55% 78%,55% 60%);animation:dsp-type var(--dsp-cycle) steps(2,end) infinite',
    matrix: 'background:radial-gradient(circle,currentColor 0 32%,transparent 36%) 0 0 / 20% 33.333%;animation:dsp-pixels var(--dsp-cycle) ease-in-out infinite',
  }
  const focus = {glyph:'inset 2px 0 0', gate:'inset 0 -2px 0',caret:'inset 0 0 0 1px',
    matrix:'inset -2px 0 0'}[s.mode] ?? 'inset 0 -1px 0'
  const enter = {glyph:'0 5px',gate:'0 0',caret:'5px 0',matrix:'-5px 0'}[s.mode] ?? '0 3px'
  const ms = id => (s.timings[s.mode][id]/s.rate)+'ms'
  return `
@font-face {
  font-family: "DSH Inkline"; src: url("${fontUrl}") format("woff2"); font-display: swap;
  font-variation-settings: "THME" ${s.ink === 'color' ? 1 : 0}, "DPTH" 75;
}
body {
  ${s.text ? '--dsh-font-family-text:'+text+' !important; --dsw-font-family:'+text+' !important; font-family:var(--dsw-font-family);' : ''}
  ${ink ? '--dsh-font-family-code:'+mono+' !important;--ds-font-family-code:'+mono+' !important;' : ''}
  --dsp-palette:light;
  --dsp-cycle:${ms('cycle')};
  --dsp-switch:${s.motion ? ms('toggle') : '0ms'};
  --dsp-size:max(var(--dsh-code-font-size,11px),${ink ? s.minimum : 0}px);
}
body[data-ds-dark-theme] { --dsp-palette:dark }
${ink ? `
${s.minimum ? `
body [data-code-block-content] pre {
  font-size:var(--dsp-size);
  line-height:calc(var(--dsp-size) + 8px);
}` : ''}
body :is(pre,code,kbd,samp,[data-code-block-content]) {
  font-family:var(--ds-font-family-code) !important;
  font-kerning:none; font-feature-settings:"rlig" 1; text-autospace:no-autospace;
  font-variation-settings:"THME" ${s.ink === 'color' ? 1 : 0},"DPTH" 75;
  font-palette:var(--dsp-palette);
}
body :is(pre.shiki, code:has([style*="--shiki-"]), [data-code-block-banner] code) :is(code,span) {
  font-variation-settings:"THME" 0;
}
` : ''}
@media(prefers-reduced-motion:no-preference) {
${s.motion ? `
[data-sidebar-scrollport] :is(button,[role="button"],[role="treeitem"],a), [data-composer-card] button, .dsp-settings button {
  transition-property:background-color,color,box-shadow;
  transition-duration:${ms('hover')};
  transition-timing-function:cubic-bezier(.2,.75,.2,1);
}
[data-composer-card] button, .dsp-settings button { transition-property:background-color,color,translate,box-shadow }
@media(hover:hover) {
  [data-sidebar-scrollport] :is(button,[role="button"],[role="treeitem"],a):not(:disabled):hover {
    box-shadow:${focus} color-mix(in srgb,currentColor 38%,transparent);
  }
}
[data-composer-card] button:active:not(:disabled), .dsp-settings button:active {translate:0 1px;transition-duration:${ms('press')}}
[data-composer-card]:focus-within {
  outline:1px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 34%,transparent);
  outline-offset:1px;
}
[data-conversation-session], [data-streaming="true"]:not(span), [data-submission-echo], .dsp-settings {
  animation:dsp-appear ${ms('session')} cubic-bezier(.2,.75,.2,1) both;
}
[data-streaming="true"]:not(span) { animation-duration:${ms('stream')} }
[data-submission-echo] { animation-duration:${ms('send')} }
@keyframes dsp-appear { from {opacity:.1;translate:${enter}} to {opacity:1;translate:none} }
` : ''}
${s.loading ? `
${loader} > * {display:none}
${loader}::after, .dsp-load::after {content:"";display:block;width:100%;height:100%;${extra ? extra.loader : effects[s.mode]}}
@keyframes dsp-pass { from {background-position:100% 0} to {background-position:0 0} }
@keyframes dsp-lock {
  0%,100%{scale:.75 .48;opacity:.6}
  30%,62%{scale:.75 .94;opacity:1}
  78%{scale:1 .66;opacity:.72}
}
@keyframes dsp-type {0%,100%{opacity:.55}50%{opacity:1}}
${extra?.keyframes ?? ''}
@keyframes dsp-pixels {
  0%,100% {scale:1 .46;opacity:.55}
  32%,58% {scale:1 1;opacity:1}
  72% {scale:.77 .8}
}
` : ''}
}
.dsp-load {display:inline-block; width:20px; height:16px; color:var(--dsw-alias-label-deep-diving)}
${!s.loading ? '.dsp-load::after { content:"···" }' : ''}
@media(prefers-reduced-motion:reduce){.dsp-load::after { content:"···" }}
`
}
