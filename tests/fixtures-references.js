/**
 * Références réelles en urologie, écrites au style Vancouver à partir des champs de PubMed
 * (esummary, décembre 2026). Chaque PMID et chaque DOI a été vérifié via les API.
 */
export const REFS = [
  {
    pmid: '7966738',
    doi: '10.1016/s0022-5347(17)31673-7',
    text: 'Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man. J Urol. 1994;152(6 Pt 2):2341-3.',
    fields: { family: 'Nelson', journal: 'J Urol', year: '1994', volume: '152', issue: '6 Pt 2', firstPage: '2341' },
  },
  {
    pmid: '39740108',
    doi: '10.1097/JU.0000000000004405',
    text: 'Ha A, Zhang CA, Li S, Langroudi AP, et al. A Contemporary Estimate of Vasectomy Failure in the United States: Analysis of US Claims Data. J Urol. 2025 May;213(5):638-647.',
    fields: { family: 'Ha', journal: 'J Urol', year: '2025', volume: '213', issue: '5', firstPage: '638' },
  },
  {
    pmid: '28277277',
    doi: '10.1016/j.eururo.2016.10.009',
    text: 'Chevalier MF, Bohner P, Pieraerts C, Lhermitte B, et al. Immunoregulation of Dendritic Cell Subsets by Inhibitory Receptors in Urothelial Cancer. Eur Urol. 2017;71(6):854-857.',
    fields: { family: 'Chevalier', journal: 'Eur Urol', year: '2017', volume: '71', issue: '6', firstPage: '854' },
  },
  {
    pmid: '39725555',
    doi: '10.1111/bju.16637',
    text: 'Amparore D, De Cillis S, Colombo M, Garzena V, et al. TYTOCARE home telemonitoring device after radical cystectomy to optimise postoperative outcomes. BJU Int. 2025;135(6):960-968.',
    fields: { family: 'Amparore', journal: 'BJU Int', year: '2025', volume: '135', issue: '6', firstPage: '960' },
  },
  {
    pmid: '39730299',
    doi: '10.1016/j.eururo.2024.12.002',
    text: 'Scilipoti P, Moschini M, Li R, Lerner SP, et al. The Financial Burden of Localized and Metastatic Bladder Cancer. Eur Urol. 2025;87(5):536-550.',
    fields: { family: 'Scilipoti', journal: 'Eur Urol', year: '2025', volume: '87', issue: '5', firstPage: '536' },
  },
];

// Candidats réellement renvoyés par Crossref (query.bibliographic, rows=3) pour la référence de Nelson et al. 1994,
// recopiés tels quels de la réponse de l'API (3 décembre 2026).
export const CROSSREF_NELSON = [
  {
    "DOI": "10.1016/s0022-5347(17)31673-7",
    "title": [
      "Retroperitoneal Pulmonary Sequestration: A Rare Congenital Anomaly in a 71-Year-Old Man"
    ],
    "container-title": [
      "Journal of Urology"
    ],
    "short-container-title": [
      "Journal of Urology"
    ],
    "issued": {
      "date-parts": [
        [
          1994,
          12
        ]
      ]
    },
    "volume": "152",
    "page": "2341-2343",
    "author": [
      {
        "family": "Nelson",
        "given": "Joel B."
      }
    ]
  },
  {
    "DOI": "10.5606/e-cvsi.2023.1523",
    "title": [
      "Pulmonary artery sling: A rare congenital anomaly masquerading as asthma in a  one-year-old male patient"
    ],
    "container-title": [
      "Cardiovascular Surgery and Interventions"
    ],
    "short-container-title": [
      "Cardiovasc Surg Int"
    ],
    "issued": {
      "date-parts": [
        [
          2023,
          7,
          21
        ]
      ]
    },
    "volume": "10",
    "page": "143-146",
    "author": [
      {
        "family": "Karaçelik",
        "given": "Mustafa"
      }
    ]
  },
  {
    "DOI": "10.26663/cts.2026.014",
    "title": [
      "Asymptomatic discovery of a rare congenital vascular anomaly in a 33-year-old male: a case of pulmonary sling syndrome"
    ],
    "container-title": [
      "Current Thoracic Surgery"
    ],
    "short-container-title": [
      "Curr Thorac Surg"
    ],
    "issued": {
      "date-parts": [
        [
          2026
        ]
      ]
    },
    "volume": "11",
    "page": "105",
    "author": [
      {
        "family": "Altuntaş",
        "given": "Bayram"
      }
    ]
  }
];

// ---------- Les mêmes références réelles, dans d'autres styles (auteurs et pages complets relevés dans PubMed, esummary) ----------

// Style des revues BJU International, Wiley et Lancet : numéro sans point, revue sans point, « année; volume: pages ».
export const BJU_STYLE = [
  '1 Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man. J Urol 1994; 152: 2341–3',
  '2 Ha A, Zhang CA, Li S et al. A contemporary estimate of vasectomy failure in the United States: analysis of US claims data. J Urol 2025; 213: 638–47',
  '3 Chevalier MF, Bohner P, Pieraerts C et al. Immunoregulation of dendritic cell subsets by inhibitory receptors in urothelial cancer. Eur Urol 2017; 71: 854–7',
];

// Style APA : année entre parenthèses après les auteurs, puis « Revue, volume(numéro), pages ».
export const APA_STYLE = [
  'Nelson, J. B., Blum, M. D., & Cook, W. A. (1994). Retroperitoneal pulmonary sequestration: A rare congenital anomaly in a 71-year-old man. The Journal of Urology, 152(6 Pt 2), 2341–2343.',
  'Ha, A., Zhang, C. A., Li, S., Langroudi, A. P., Basran, S., Scott, M., Glover, F., Del Giudice, F., & Eisenberg, M. L. (2025). A contemporary estimate of vasectomy failure in the United States: Analysis of US claims data. The Journal of Urology, 213(5), 638–647.',
  'Chevalier, M. F., Bohner, P., Pieraerts, C., Lhermitte, B., Gourmaud, J., Nobile, A., Rotman, S., Cesson, V., Martin, V., Legris, A. S., Dartiguenave, F., Gharbi, D., De Leval, L., Speiser, D. E., Nardelli-Haefliger, D., Jichlinski, P., & Derré, L. (2017). Immunoregulation of dendritic cell subsets by inhibitory receptors in urothelial cancer. European Urology, 71(6), 854–857.',
];

// Champs attendus pour ces trois références, quel que soit le style.
export const STYLE_FIELDS = [
  { pmid: '7966738', family: 'Nelson', year: '1994', volume: '152', firstPage: '2341' },
  { pmid: '39740108', family: 'Ha', year: '2025', volume: '213', firstPage: '638' },
  { pmid: '28277277', family: 'Chevalier', year: '2017', volume: '71', firstPage: '854' },
];
