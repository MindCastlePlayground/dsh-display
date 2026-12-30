export function displayCSS(s, fontUrl, alternates) {
  const extra = alternates.find(a=>a.id===s.mode)
  const mono = '"DSH Inkline Text", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", monospace'
  const text = '"Segoe UI Variable Text", "Segoe UI", "HarmonyOS Sans SC Medium", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif'
  const textUrl = fontUrl.replace(/[^/]*$/, 'InklineDuoText.woff2')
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
  font-family:"DSH Inkline Text"; src:url("${textUrl}") format("woff2"); font-display:swap;
}
@font-face {
  font-family:"DSH Inkline"; src:url("${fontUrl}") format("woff2"); font-display:swap;
  font-feature-settings:"rlig" 1;
  font-variation-settings:"THME" 1, "DPTH" 75;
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
${s.text ? `
/* Medium CJK stems merge in the small text presets. Use the regular face
   at that size without changing the user's text scale or heading weight. */
@font-face {
  font-family:"DSH Harmony Regular";
  src:local("HarmonyOS Sans SC Regular"),local("HarmonyOS_Sans_SC_Regular");
}
@container style(--dsh-content-font-size: 10px) or style(--dsh-content-font-size: 11px)
        or style(--dsh-content-font-size: 12px) or style(--dsh-content-font-size: 13px) {
  [data-conversation-session] :is([class*="_markdown"],[data-composer-input]) {
    font-family:"Segoe UI", "DSH Harmony Regular", "Microsoft YaHei UI", sans-serif;
  }
}` : ''}
${ink ? `
${s.minimum ? `
body [data-code-block-content] pre {
  font-size:var(--dsp-size);
  line-height:calc(var(--dsp-size) + 8px);
}
/* Tool cards render rows, not pre elements. Leave their toolbar and
   native diff and syntax colours to the host. */
body [data-chat-flow] :is([data-diff],[data-read]) > :last-child {
  --dsw-font-markdown-code-block:400 var(--dsp-size)/calc(var(--dsp-size) + 8px) var(--ds-font-family-code);
  font-variation-settings:"THME" 0;
  font-feature-settings:"rlig" 0;
}` : ''}
body :is(pre,code,kbd,samp,[data-code-block-content]) {
  font-family:var(--ds-font-family-code) !important;
  font-kerning:none; font-feature-settings:"rlig" 0; text-autospace:no-autospace;
  font-variation-settings:"THME" 0,"DPTH" 75;
  font-palette:var(--dsp-palette);
}
/* Override Markdown's 0.875em even in nested list items. Keep the inline
   advance on the text baseline and allow a long filename to wrap in SideChat. */
body [data-conversation-session] [class*="_markdown"] :not(pre) > code {
  display:inline;
  font-size:max(1em,min(14px,var(--dsp-size),calc(1em + 2px))) !important;
  line-height:inherit;
  overflow-wrap:anywhere;
  box-decoration-break:clone;
}
${s.ink === 'color' ? `
/* Reuse the scrollport's tiles when painted code moves. A transform on
   the text itself can soften small glyphs and change positioned children. */
[data-conversation-scroll] { will-change:scroll-position }
body code[data-dsp-ink], .dsp-settings pre code {
  font-family:"DSH Inkline",var(--ds-font-family-code) !important;
  font-feature-settings:"rlig" 1 !important;
  font-variation-settings:"THME" 1,"DPTH" 75 !important;
}
code::highlight(dsp-comment) { color:#747474 }
code::highlight(dsp-string) { color:#297a3a }
code::highlight(dsp-number), code::highlight(dsp-type) { color:#0068d6 }
code::highlight(dsp-keyword) { color:#bd2864 }
code::highlight(dsp-call) { color:#7820bc }
body[data-ds-dark-theme] code::highlight(dsp-comment) { color:#b5b5b5 }
body[data-ds-dark-theme] code::highlight(dsp-string) { color:#62c073 }
body[data-ds-dark-theme] code::highlight(dsp-number), body[data-ds-dark-theme] code::highlight(dsp-type) { color:#52a8ff }
body[data-ds-dark-theme] code::highlight(dsp-keyword) { color:#f75f8f }
body[data-ds-dark-theme] code::highlight(dsp-call) { color:#bf7af0 }
` : ''}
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
[data-conversation-session] [data-composer-card] {
  animation:dsp-session ${ms('session')} cubic-bezier(.2,.75,.2,1);
}
@keyframes dsp-session { from {opacity:.82} to {opacity:1} }
[data-streaming="true"]:not(span), [data-submission-echo], .dsp-settings {
  animation:dsp-appear ${ms('session')} cubic-bezier(.2,.75,.2,1) backwards;
}
[data-streaming="true"]:not(span) { animation-duration:${ms('stream')} }
[data-submission-echo] { animation-duration:${ms('send')} }
@keyframes dsp-appear { from {opacity:.1;translate:${enter}} to {opacity:1;translate:none} }
` : ''}
${s.loading ? `
${s.gpu ? `
.dsp-session-rail {will-change:transform}
.dsp-session-sweep, [data-chat-flow] > [class$="_hint"]:first-child::after {
  will-change:opacity;
}
.dsp-session-sweep::after, ${loader}::after, .dsp-load::after {
  will-change:transform,opacity;
}` : ''}
.dsp-session-rail {
  position:absolute;inset:0 auto auto 0;width:calc(100% - var(--dsh-chat-end-inset,0px));
  height:68px;z-index:8;pointer-events:none;contain:strict;
}
.dsp-session-sweep[data-rail]::after {display:none}
/* The sweep lives inside each pane, above the old transcript and below
   the sticky composer. Only transform and opacity change while Chat is busy. */
.dsp-session-sweep {
  position:absolute;inset:0 var(--dsh-chat-end-inset,0px) 120px 0;
  z-index:8;pointer-events:none;overflow:hidden;contain:strict;
  color:var(--dsw-alias-state-business-primary);
  background:linear-gradient(180deg,color-mix(in srgb,currentColor 5%,var(--dsw-alias-bg-base)),var(--dsw-alias-bg-base) 52%);
  animation:dsp-page-out 265ms ease-out both;
}
.dsp-session-sweep::after {
  content:"";position:absolute;inset:0 auto 0 0;width:56%;
  background:linear-gradient(90deg,transparent,currentColor 56%,transparent) top / 100% 2px no-repeat,
    radial-gradient(ellipse 48% 56% at 50% 0%,color-mix(in srgb,currentColor 14%,transparent),transparent);
  animation:dsp-scan-page calc(var(--dsp-cycle)*.6) cubic-bezier(.33,0,.67,1) infinite;
}
@keyframes dsp-page-out { 0%,45%{opacity:0} 100%{opacity:.62} }
@keyframes dsp-scan-page { from{transform:translateX(-100%)} to{transform:translateX(185%)} }

/* The native history hint is local to its flow. Its removal also ends the
   animation, independently in main, embedded and right-hand conversations. */
[data-chat-flow] > [class$="_hint"]:first-child {
  position:relative;overflow:hidden;isolation:isolate;
  padding-bottom:clamp(0px,calc(var(--dsh-conversation-viewport-height,100vh) - var(--dsh-composer-height,0px) - 80px),166px);
}
[data-chat-flow] > [data-dsp-progress]:first-child { color:transparent }
[data-chat-flow] > [class$="_hint"]:first-child::before,
[data-chat-flow] > [class$="_hint"]:first-child::after {
  content:"";position:absolute;inset:46px 0 0;pointer-events:none;
  mask:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 120' preserveAspectRatio='none'><path d='M4 4H355 M4 26H432 M4 48H274 M4 88H394 M4 110H206' stroke='white' stroke-width='8' stroke-linecap='round'/></svg>") left top / 100% 120px no-repeat;
}
[data-chat-flow] > [class$="_hint"]:first-child::before {
  background:color-mix(in srgb,var(--dsw-alias-label-secondary) 13%,transparent);
}
[data-chat-flow] > [class$="_hint"]:first-child::after {
  background:linear-gradient(95deg,transparent 5%,color-mix(in srgb,var(--dsw-alias-state-business-primary) 17%,transparent),transparent 95%);
  animation:dsp-ink-lines var(--dsp-cycle) ease-in-out infinite;
}
@keyframes dsp-ink-lines { 0%,100%{opacity:.16} 48%{opacity:1} }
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
${s.gpu ? '#dsp-boot, .dsp-preview:popover-open {will-change:opacity}' : ''}
}
.dsp-load {display:inline-block; width:20px; height:16px; color:var(--dsw-alias-label-deep-diving)}
@media(prefers-reduced-motion:reduce){.dsp-session-sweep{display:none}}
${!s.loading ? '.dsp-load::after { content:"···" }' : ''}
@media(prefers-reduced-motion:reduce){.dsp-load::after { content:"···" }}
`
}
