const { chromium } = require('playwright'); const fs = require('fs')
;(async () => { const b = await chromium.launch(); const p = await b.newPage()
  const svg = fs.readFileSync('public/icon.svg', 'utf8')
  for (const s of [192, 512]) { await p.setViewportSize({ width: s, height: s })
    await p.setContent(`<style>body{margin:0}svg{width:${s}px;height:${s}px;display:block}</style>${svg}`)
    await p.screenshot({ path: `public/icon-${s}.png` }) }
  await b.close() })()
