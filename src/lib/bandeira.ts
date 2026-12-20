// Bandeira em imagem (arquivos em /bandeiras, do projeto flag-icons, licença MIT), para não depender de emoji, que não aparece no Windows
export const codigoBandeira = (e = '') => {
  const cps = [...e].map((c) => c.codePointAt(0) || 0).filter((c) => c >= 0x1f1e6 && c <= 0x1f1ff);
  return cps.length === 2 ? cps.map((c) => String.fromCharCode(c - 0x1f1e6 + 97)).join('') : '';
};
