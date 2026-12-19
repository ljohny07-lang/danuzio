import sharp from 'sharp';
const [,, src, out] = process.argv;
const t = await sharp(src).trim({background:'#0e0e0e', threshold:18}).toBuffer({resolveWithObject:true});
const {width:w,height:h} = t.info;
let img;
const r = w/h;
if (r >= 1.55 && r <= 1.65) {
  img = sharp(t.data).resize(1200,750,{fit:'cover'});
} else {
  // imagem inteira no quadro: fundo desfocado da própria foto + foto completa por cima
  const bg = await sharp(t.data).resize(1200,750,{fit:'cover'}).blur(30).modulate({brightness:0.55}).toBuffer();
  const fg = await sharp(t.data).resize(1200,750,{fit:'inside'}).toBuffer();
  img = sharp(bg).composite([{input:fg, gravity:'center'}]);
}
await img.webp({quality:80}).toFile(out);
console.log(out, w, h);
