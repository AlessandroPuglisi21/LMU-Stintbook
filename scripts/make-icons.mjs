// Converte build/icon.svg in build/icon.png (512 px) e build/icon.ico (multi-risoluzione).
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import { readFileSync, writeFileSync } from 'node:fs'

const svg = readFileSync('build/icon.svg')
const render = (size) => sharp(svg, { density: 384 }).resize(size, size).png().toBuffer()

writeFileSync('build/icon.png', await render(512))
writeFileSync('src/renderer/src/assets/logo.png', await render(128))
const sizes = [16, 24, 32, 48, 64, 128, 256]
const pngs = await Promise.all(sizes.map(render))
writeFileSync('build/icon.ico', await pngToIco(pngs))
console.log(`Icone create: build/icon.png (512px), build/icon.ico (${sizes.join(', ')} px)`)
