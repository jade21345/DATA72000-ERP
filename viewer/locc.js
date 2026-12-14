// Library of Congress Classification: names of the subclasses (first two or three letters).
// A single letter (e.g. "D", from codes like "D501") means the class's general section.
// Classes E and F have no letter subclasses, only numbers.
export const LOCC_SUB = {
  A: 'General works', AC: 'Collections & collected works', AE: 'Encyclopedias', AG: 'Dictionaries & general reference',
  AI: 'Indexes', AM: 'Museums & collectors', AN: 'Newspapers', AP: 'Periodicals', AS: 'Academies & learned societies',
  AY: 'Yearbooks, almanacs & directories', AZ: 'History of scholarship',

  B: 'Philosophy (general)', BC: 'Logic', BD: 'Speculative philosophy', BF: 'Psychology', BH: 'Aesthetics', BJ: 'Ethics',
  BL: 'Religions & mythology', BM: 'Judaism', BP: 'Islam', BQ: 'Buddhism', BR: 'Christianity', BS: 'The Bible',
  BT: 'Doctrinal theology', BV: 'Practical theology', BX: 'Christian denominations',

  C: 'Auxiliary sciences of history (general)', CB: 'History of civilisation', CC: 'Archaeology', CD: 'Diplomatics & archives',
  CE: 'Chronology', CJ: 'Numismatics', CN: 'Inscriptions & epigraphy', CR: 'Heraldry', CS: 'Genealogy', CT: 'Biography',

  D: 'World history (general)', DA: 'Great Britain & Ireland', DAW: 'Central Europe', DB: 'Austria & Hungary', DC: 'France',
  DD: 'Germany', DE: 'Greco-Roman world', DF: 'Greece', DG: 'Italy', DH: 'Low Countries', DJ: 'Netherlands',
  DJK: 'Eastern Europe', DK: 'Russia & former Soviet states', DL: 'Scandinavia', DP: 'Spain & Portugal', DQ: 'Switzerland',
  DR: 'Balkans & Turkey', DS: 'Asia', DT: 'Africa', DU: 'Oceania', DX: 'Romani peoples',

  E: 'History of the Americas (US)', F: 'History of the Americas (local)',

  G: 'Geography (general)', GA: 'Mathematical geography & cartography', GB: 'Physical geography', GC: 'Oceanography',
  GE: 'Environmental sciences', GF: 'Human ecology', GN: 'Anthropology', GR: 'Folklore', GT: 'Manners & customs',
  GV: 'Recreation & leisure',

  H: 'Social sciences (general)', HA: 'Statistics', HB: 'Economic theory', HC: 'Economic history', HD: 'Industry, land & labour',
  HE: 'Transport & communications', HF: 'Commerce', HG: 'Finance', HJ: 'Public finance', HM: 'Sociology',
  HN: 'Social history & conditions', HQ: 'Family, marriage & gender', HS: 'Societies & clubs', HT: 'Communities & classes',
  HV: 'Social welfare & criminology', HX: 'Socialism, communism & anarchism',

  J: 'Legislative documents', JA: 'Political science (general)', JC: 'Political theory', JF: 'Political institutions',
  JK: 'US politics', JL: 'Canada & Latin America politics', JN: 'European politics', JQ: 'Asia, Africa & Oceania politics',
  JS: 'Local government', JV: 'Colonies & emigration', JX: 'International law (old)', JZ: 'International relations',

  K: 'Law (general)', KD: 'UK & Irish law', KE: 'Canadian law', KF: 'US law', KZ: 'Law of nations',

  L: 'Education (general)', LA: 'History of education', LB: 'Theory & practice of education', LC: 'Special aspects of education',
  LD: 'US schools & universities', LE: 'Americas schools', LF: 'European schools', LG: 'Asian, African & Oceanian schools',
  LH: 'School magazines', LJ: 'Student societies', LT: 'Textbooks',

  M: 'Music (scores)', ML: 'Writing about music', MT: 'Music instruction',

  N: 'Visual arts (general)', NA: 'Architecture', NB: 'Sculpture', NC: 'Drawing & design', ND: 'Painting',
  NE: 'Printmaking', NK: 'Decorative arts', NX: 'Arts in general',

  P: 'Language & literature (general)', PA: 'Greek & Latin', PB: 'Celtic & modern languages', PC: 'Romance languages',
  PD: 'Germanic languages', PE: 'English language', PF: 'West Germanic languages', PG: 'Slavic & Baltic literature',
  PH: 'Finno-Ugric & Basque', PJ: 'Middle Eastern languages & literature', PK: 'Indo-Iranian languages & literature',
  PL: 'East Asian, African & Oceanic', PM: 'Indigenous American & artificial languages', PN: 'Literature (general)',
  PQ: 'French, Italian, Spanish & Portuguese literature', PR: 'English literature', PS: 'American literature',
  PT: 'German, Dutch & Scandinavian literature', PZ: 'Fiction & children’s literature',

  Q: 'Science (general)', QA: 'Mathematics', QB: 'Astronomy', QC: 'Physics', QD: 'Chemistry', QE: 'Geology',
  QH: 'Natural history & biology', QK: 'Botany', QL: 'Zoology', QM: 'Human anatomy', QP: 'Physiology', QR: 'Microbiology',

  R: 'Medicine (general)', RA: 'Public health', RB: 'Pathology', RC: 'Internal medicine', RD: 'Surgery', RE: 'Ophthalmology',
  RF: 'Ear, nose & throat', RG: 'Gynaecology & obstetrics', RJ: 'Paediatrics', RK: 'Dentistry', RL: 'Dermatology',
  RM: 'Therapeutics & pharmacology', RS: 'Pharmacy', RT: 'Nursing', RV: 'Botanic medicine', RX: 'Homeopathy',
  RZ: 'Other systems of medicine',

  S: 'Agriculture (general)', SB: 'Plant culture & gardening', SD: 'Forestry', SF: 'Animal husbandry',
  SH: 'Fisheries', SK: 'Hunting',

  T: 'Technology (general)', TA: 'Engineering (general)', TC: 'Hydraulic engineering', TD: 'Environmental technology',
  TE: 'Road engineering', TF: 'Railway engineering', TG: 'Bridge engineering', TH: 'Building construction',
  TJ: 'Mechanical engineering', TK: 'Electrical engineering', TL: 'Motor vehicles & aeronautics',
  TN: 'Mining & metallurgy', TP: 'Chemical technology', TR: 'Photography', TS: 'Manufacturing', TT: 'Handicrafts',
  TX: 'Home economics & cookery',

  U: 'Military science (general)', UA: 'Armies', UB: 'Military administration', UC: 'Military supply & transport',
  UD: 'Infantry', UE: 'Cavalry', UF: 'Artillery', UG: 'Military engineering', UH: 'Other military services',

  V: 'Naval science (general)', VA: 'Navies', VB: 'Naval administration', VC: 'Naval supply', VD: 'Naval seamen',
  VE: 'Marines', VF: 'Naval ordnance', VG: 'Other naval services', VK: 'Navigation & merchant marine', VM: 'Shipbuilding',

  Z: 'Books, libraries & bibliography', ZA: 'Information resources',
};
