/**
 * Balises « citation_… » réellement posées par les éditeurs dans la page d'un article : celles que lit l'extension.
 *
 * Springer : page lue avec curl le 7 décembre 2026 (les cinq balises ci-dessous, recopiées telles quelles).
 * Les pages d'Elsevier (ScienceDirect), de Wiley et de Wolters Kluwer (AUA Journals) refusent la lecture
 * automatique : leurs balises s'ajouteront ici à partir de pages enregistrées à la main depuis le navigateur.
 */
export const PAGE_TAG_SETS = {
  springer: {
    url: 'https://link.springer.com/article/10.1007/s00345-024-05417-z',
    tags: {
      citation_pdf_url: 'https://link.springer.com/content/pdf/10.1007/s00345-024-05417-z.pdf',
      citation_journal_title: 'World Journal of Urology',
      citation_title: 'Identifying optimal candidates for active surveillance in low-grade intermediate-risk non-muscle invasive bladder cancer',
      citation_publication_date: '2025/12',
      citation_doi: '10.1007/s00345-024-05417-z',
    },
    expected: {
      doi: '10.1007/s00345-024-05417-z',
      title: 'Identifying optimal candidates for active surveillance in low-grade intermediate-risk non-muscle invasive bladder cancer',
      pdf: 'https://link.springer.com/content/pdf/10.1007/s00345-024-05417-z.pdf',
      journal: 'World Journal of Urology',
      year: '2025',
    },
  },
};
