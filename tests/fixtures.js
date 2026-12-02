/**
 * Articles réels utilisés dans les tests. Chaque paire PMID ↔ DOI a été vérifiée
 * via NCBI esummary (décembre 2026) ; les tests d'intégration la revérifient en ligne.
 */
export const ARTICLES = {
  eurUrol: { pmid: '39730299', doi: '10.1016/j.eururo.2024.12.002', journal: 'Eur Urol' },
  eurUrolRecent: {
    pmid: '43119874',
    doi: '10.1016/j.eururo.2026.11.009',
    title: 'Two-year Functional and Oncological Outcomes of the NeuroSAFE PROOF Randomised Controlled Trial',
    // URL renvoyée par l'API de doi.org pour ce DOI.
    publisherUrl: 'https://linkinghub.elsevier.com/retrieve/pii/S0302283826025108',
  },
  bjui: { pmid: '39725555', doi: '10.1111/bju.16637', journal: 'BJU Int' },
  bjuiPmc: { pmid: '36424894', doi: '10.1111/bju.15935', pmc: 'PMC10205912', journal: 'BJU Int' },
  wju: { pmid: '39739061', doi: '10.1007/s00345-024-05417-z', journal: 'World J Urol' },
  jUrol: { pmid: '39740108', doi: '10.1097/JU.0000000000004405', journal: 'J Urol' },
  // Ancien DOI du Journal of Urology, avec parenthèses.
  jUrolOld: { pmid: '7966738', doi: '10.1016/s0022-5347(17)31673-7', journal: 'J Urol' },
  // J Urol 2001 : pas de DOI dans PubMed, pas de lien éditeur (LinkOut) non plus.
  jUrolNoDoi: { pmid: '11696826', journal: 'J Urol' },
  // Eur Urol 2016 : elink prlinks renvoie ce lien éditeur.
  eurUrolPrlink: { pmid: '28277277', prlink: 'https://linkinghub.elsevier.com/retrieve/pii/S0302-2838(16)30712-6' },
};

// Adresse ScienceDirect de l'article eurUrolPrlink (PII S0302-2838(16)30712-6).
export const SCIENCEDIRECT_URL = 'https://www.sciencedirect.com/science/article/pii/S0302283816307126';
