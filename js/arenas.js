/* ============================================================================
 * Arenas — dados físicos e paleta de cada campo.
 * Cada arena é um "folheto": uma cor de papel, tinta preta e poucas cores de
 * apoio. `fis` muda como a bola se comporta (documento, seção 4: "limites
 * físicos e superfícies que influenciam a bola").
 *   quique: restituição no chão   atrito: perda no quique   rolo: freio ao rolar
 *   vento: aceleração lateral máxima   grav: multiplicador da gravidade da bola
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const base = { quique: 0.68, atrito: 0.04, rolo: 0.55, vento: 0, grav: 1 };
  const A = (id, d) => Object.assign({ id }, d, { fis: Object.assign({}, base, d.fis) });

  PJ.ARENAS = [
    A('feira', {
      nome: 'Feira de sábado', nota: 'Chão batido. A bola quica no ponto certo.',
      cor: { ceu: '#F7C23E', ceu2: '#EBA524', longe: '#D98B1E', meio: '#A85A17', sol: '#FFF1C2', chao: '#B5532A', chao2: '#8C3C1D', apoio: '#D8362F' },
    }),
    A('praia', {
      nome: 'Praia das jangadas', nota: 'Areia fofa: a bola morre no chão. E venta.',
      fis: { quique: 0.52, atrito: 0.12, rolo: 1.5, vento: 170 },
      cor: { ceu: '#58C2C4', ceu2: '#3DA6AF', longe: '#2C8E9C', meio: '#1C6B7C', sol: '#FFF4CF', chao: '#F2D58A', chao2: '#D9AF58', apoio: '#F0633B' },
    }),
    A('caatinga', {
      nome: 'Caatinga ao meio-dia', nota: 'Barro rachado e duro: quique alto.',
      fis: { quique: 0.83, atrito: 0.02, rolo: 0.4 },
      cor: { ceu: '#F4845C', ceu2: '#E2683F', longe: '#C94F2E', meio: '#93331F', sol: '#FFE08A', chao: '#E3A857', chao2: '#BC7B34', apoio: '#2F7D4F' },
    }),
    A('rio', {
      nome: 'Beira do São Francisco', nota: 'Barranco úmido. A bola corre rasteira.',
      fis: { quique: 0.66, atrito: 0.03, rolo: 0.25 },
      cor: { ceu: '#8CCBE8', ceu2: '#69B2D8', longe: '#4A93BF', meio: '#2B6A95', sol: '#FFFFFF', chao: '#C98A4B', chao2: '#9C6330', apoio: '#E2483A' },
    }),
    A('mata', {
      nome: 'Mata encantada', nota: 'Folha seca no chão: a bola perde força.',
      fis: { quique: 0.62, atrito: 0.08, rolo: 0.95 },
      cor: { ceu: '#5DB07E', ceu2: '#47976A', longe: '#2F7A55', meio: '#1C5A3E', sol: '#E9F7B5', chao: '#3B6B34', chao2: '#264A23', apoio: '#F29A2E' },
    }),
    A('saojoao', {
      nome: 'Noite de São João', nota: 'Fogueira, bandeirinha e quique normal.',
      cor: { ceu: '#4B3A8C', ceu2: '#3B2C74', longe: '#2D205C', meio: '#1E1444', sol: '#FFE9A6', chao: '#8A4A2C', chao2: '#5F2F1B', apoio: '#F25C78' },
      noite: true,
    }),
    A('encruzilhada', {
      nome: 'Encruzilhada', nota: 'Vento de alma penada e bola mais leve.',
      fis: { vento: 110, grav: 0.86 },
      cor: { ceu: '#D8436F', ceu2: '#B92F5B', longe: '#8F1F49', meio: '#5E1233', sol: '#FFD7DF', chao: '#33121F', chao2: '#1D0A12', apoio: '#F7C23E' },
      noite: true,
    }),
    A('oficina', {
      nome: 'Oficina do xilógrafo', nota: 'Campo de madeira talhada: a bola voa.',
      fis: { quique: 0.8, atrito: 0.015, rolo: 0.3 },
      cor: { ceu: '#FBF3E0', ceu2: '#EFE2C4', longe: '#E5B8A2', meio: '#D2543F', sol: '#F28FA6', chao: '#C48A4A', chao2: '#97622E', apoio: '#2B6FA3' },
    }),
  ];
  PJ.ARENA = {};
  for (const a of PJ.ARENAS) PJ.ARENA[a.id] = a;
})(globalThis.PJ);
