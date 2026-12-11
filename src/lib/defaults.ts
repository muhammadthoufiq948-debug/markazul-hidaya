import type { PortalKind, SchoolDB } from '@/types/school';

export const DEFAULT_CLASSES = ['HS1', 'HS2', 'BS1', 'BS2', 'BS3'];
export const COLLEGE_CLASSES = [
  'DEGREE - B.A',
  'DEGREE - B.COM',
  'DEGREE - B.CA',
  'DEGREE - B.Sc',
  'PUC - ARTS',
  'PUC - COMMERCE',
  'PUC - SCIENCE',
];

export function portalDocId(portal?: PortalKind): 'main' | 'college' {
  return portal === 'college' ? 'college' : 'main';
}

export function createDefaultDB(portal: PortalKind = 'school'): SchoolDB {
  const isCollege = portal === 'college';
  return {
    students: [],
    teachers: [],
    classes: isCollege ? [...COLLEGE_CLASSES] : [...DEFAULT_CLASSES],
    madrasaClasses: [],
    madrasaClassTeachers: {},
    batches: [],
    periods: {},
    tt: {},
    att: {},
    madrasaAtt: {},
    tatt: {},
    fin: [],
    marks: [],
    examMarks: [],
    notices: [],
    leaves: [],
    hol: [],
    profileRequests: [],
    homework: [],
    teacherSubmissionTasks: [],
    teacherSubmissions: [],
    feeAdjustments: [],
    complaints: [],
    settings: {
      name: isCollege ? 'Markazul Hidaya College' : 'Markazul Hidaya Kottampadi',
      theme: 'soft',
      receiptSchoolName: isCollege ? 'MARKAZUL HIDAYA COLLEGE' : 'MARKAZ PUBLIC SCHOOL',
      receiptStyle: 'classic',
      v2: 1,
      v3: 1,
    },
    cls7: 1,
    bs4Removed: 1,
    tt7: 1,
    nb: 1,
  };
}

export function normalizeDB(
  raw: Partial<SchoolDB> | null | undefined,
  portal: PortalKind = 'school'
): SchoolDB {
  const base = createDefaultDB(portal);
  const fallbackClasses = portal === 'college' ? [...COLLEGE_CLASSES] : [...DEFAULT_CLASSES];
  const db: SchoolDB = {
    ...base,
    ...(raw || {}),
    students: Array.isArray(raw?.students) ? raw.students : [],
    teachers: Array.isArray(raw?.teachers) ? raw.teachers : [],
    classes: (Array.isArray(raw?.classes) ? raw.classes : fallbackClasses).filter(
      (cls) => cls !== 'BS5'
    ),
    madrasaClasses: Array.isArray(raw?.madrasaClasses) ? raw.madrasaClasses : [],
    madrasaClassTeachers:
      raw?.madrasaClassTeachers && typeof raw.madrasaClassTeachers === 'object'
        ? raw.madrasaClassTeachers
        : {},
    batches: Array.isArray(raw?.batches) ? raw.batches : [],
    periods: raw?.periods && typeof raw.periods === 'object' ? raw.periods : {},
    tt: raw?.tt && typeof raw.tt === 'object' ? raw.tt : {},
    att: raw?.att && typeof raw.att === 'object' ? raw.att : {},
    madrasaAtt: raw?.madrasaAtt && typeof raw.madrasaAtt === 'object' ? raw.madrasaAtt : {},
    tatt: raw?.tatt && typeof raw.tatt === 'object' ? raw.tatt : {},
    fin: Array.isArray(raw?.fin) ? raw.fin : [],
    marks: Array.isArray(raw?.marks) ? raw.marks : [],
    examMarks: Array.isArray(raw?.examMarks) ? raw.examMarks : [],
    madrasaExamMarks: Array.isArray(raw?.madrasaExamMarks) ? raw.madrasaExamMarks : [],
    notices: Array.isArray(raw?.notices) ? raw.notices : [],
    leaves: Array.isArray(raw?.leaves) ? raw.leaves : [],
    hol: Array.isArray(raw?.hol) ? raw.hol : [],
    profileRequests: Array.isArray(raw?.profileRequests) ? raw.profileRequests : [],
    homework: Array.isArray(raw?.homework) ? raw.homework : [],
    teacherSubmissionTasks: Array.isArray(raw?.teacherSubmissionTasks) ? raw.teacherSubmissionTasks : [],
    teacherSubmissions: Array.isArray(raw?.teacherSubmissions) ? raw.teacherSubmissions : [],
    feeAdjustments: Array.isArray(raw?.feeAdjustments) ? raw.feeAdjustments : [],
    complaints: Array.isArray(raw?.complaints) ? raw.complaints : [],
    settings: {
      ...base.settings,
      ...(raw?.settings && typeof raw.settings === 'object' ? raw.settings : {}),
    },
  };

  if (db.settings.name === 'Markazul Hidaya Pottamudi') {
    db.settings.name = 'Markazul Hidaya Kottampadi';
  }
  if (!db.settings.receiptSchoolName) {
    db.settings.receiptSchoolName = base.settings.receiptSchoolName;
  }
  if (!db.settings.theme) {
    db.settings.theme = 'soft';
  }

  // Ensure every class has Sunday..Saturday 1-period arrays initialized cleanly
  const nextPeriods = { ...db.periods };
  delete nextPeriods.BS5;
  db.periods = nextPeriods;

  const nextTt: SchoolDB['tt'] = {};
  for (const cls of db.classes) {
    const existingClassTt = db.tt[cls] || {};
    const normalizedDays: Record<number, SchoolDB['periods'][string]> = {};
    for (let d = 0; d < 7; d++) {
      const dayEntries = existingClassTt[d] ?? db.periods[cls] ?? [];
      normalizedDays[d] = Array.isArray(dayEntries) && dayEntries.length && dayEntries[0] ? [dayEntries[0]] : [];
    }
    nextTt[cls] = normalizedDays;
  }
  db.tt = nextTt;

  return db;
}
