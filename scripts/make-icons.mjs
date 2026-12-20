// Converte build/logo.png (il logo ritagliato, sfondo trasparente) in build/icon.png (512 px),
// build/icon.ico (multi-risoluzione) e nel logo dell'interfaccia.
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import { writeFileSync } from 'node:fs'

const render = (size) => sharp('build/logo.png').resize(size, size, { kernel: 'lanczos3' }).png().toBuffer()

writeFileSync('build/icon.png', await render(512))
writeFileSync('src/renderer/src/assets/logo.png', await render(128))
const sizes = [16, 24, 32, 48, 64, 128, 256]
const pngs = await Promise.all(sizes.map(render))
writeFileSync('build/icon.ico', await pngToIco(pngs))
console.log(`Icone create: build/icon.png (512px), build/icon.ico (${sizes.join(', ')} px)`)
