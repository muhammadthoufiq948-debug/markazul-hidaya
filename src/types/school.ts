export type UserRole = 'admin' | 'teacher' | 'student';
export type PortalKind = 'school' | 'college';

export interface SessionUser {
  id: string;
  role: UserRole;
  name: string;
  portal?: PortalKind;
}

export interface Student {
  id: string;
  name: string;
  roll?: string;
  adm?: string;
  phone: string;
  email?: string;
  dob?: string;
  gender?: string;
  address?: string;
  fatherName?: string;
  fatherPhone?: string;
  motherName?: string;
  motherPhone?: string;
  guardian?: string;
  gphone?: string;
  cls: string;
  madrasaCls?: string;
  batch?: string;
  adm2?: string;
  feeTotal?: number;
  monthlyFee?: number;
  pw: string;
  status?: 'Active' | 'Archived' | string;
  photo?: string;
}

export interface Teacher {
  id: string;
  name: string;
  phone?: string;
  email: string;
  pw: string;
  gender?: string;
  dob?: string;
  address?: string;
  category?: 'school' | 'madrasa';
  madrasaClass?: string;
  madrasaClasses?: string[];
  status?: 'Active' | 'Archived' | string;
  photo?: string;
}

export interface PeriodEntry {
  sub?: string;
  t?: string;
  s?: string;
  e?: string;
}

export type AttendanceStatus = 'P' | 'A' | 'L';
export type AttendanceMap = Record<string, Record<string, AttendanceStatus>>;
export type TeacherAttendanceMap = Record<string, Record<string, 'P' | 'A'>>;

export interface FinanceEntry {
  id: string;
  date: string;
  sid: string;
  type: 'paid' | 'due';
  amt: number;
  desc: string;
  by?: string;
  receiptNo?: string;
  receiptName?: string;
  receiptPhone?: string;
  feeMonth?: string;
  paymentMode?: string;
  previouslyPaid?: number;
  totalFeeAtPayment?: number;
  paidAfter?: number;
  balanceAfter?: number;
}

export interface MonthlyMark {
  sid: string;
  m: string;
  v: number;
}

export interface ExamMark {
  id: string;
  sid: string;
  subject: string;
  exam: string;
  date: string;
  obtained: number;
  maximum: number;
  by?: string;
}

export interface Notice {
  id: string;
  t: string;
  b: string;
  date: string;
}

export interface LeaveRequest {
  id: string;
  uid: string;
  name: string;
  role: UserRole;
  from: string;
  to: string;
  r: string;
  st: 'Pending' | 'Approved' | 'Rejected';
}

export interface Holiday {
  id: string;
  from: string;
  to: string;
  r: string;
}

export interface ProfileRequest {
  id: string;
  sid: string;
  studentName?: string;
  changes: Record<string, string>;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
  reviewNote?: string;
  reviewedAt?: string;
}

export interface HomeworkSubmission {
  sid: string;
  studentName: string;
  date: string;
  fileName: string;
  fileType: string;
  fileData: string;
  note?: string;
}

export interface HomeworkItem {
  id: string;
  cls: string;
  title: string;
  subject: string;
  details: string;
  dueDate: string;
  by: string;
  byId?: string;
  createdAt: string;
  submissions: HomeworkSubmission[];
}

export interface TeacherSubmissionTask {
  id: string;
  title: string;
  dueDate: string;
  details: string;
  createdAt: string;
  createdBy?: string;
}

export interface TeacherSubmission {
  id: string;
  taskId: string;
  teacherId: string;
  teacherName: string;
  date: string;
  createdAt: string;
  receiptNo: string;
  note?: string;
  fileName?: string;
  fileType?: string;
  fileData?: string | null;
}

export interface FeeAdjustment {
  id: string;
  sid: string;
  date: string;
  direction: 'add' | 'reduce';
  amount: number;
  note?: string;
  by?: string;
}

export interface ComplaintItem {
  id: string;
  uid: string;
  name: string;
  role: UserRole | string;
  cls?: string;
  sid?: string;
  studentName?: string;
  subject: string;
  message: string;
  date: string;
  status: 'Open' | 'Resolved';
  resolvedAt?: string;
}

export interface PublicBranding {
  name?: string;
  logo?: string;
  bg?: string;
  loginBg?: string;
  vision?: string;
  mission?: string;
}

export interface SchoolSettings {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  vision?: string;
  mission?: string;
  theme?: 'soft' | 'light' | 'dark';
  appColor?: string;
  logo?: string;
  bg?: string;
  loginBg?: string;
  appBg?: string;
  adminPhoto?: string;
  adminName?: string;
  adminEmail?: string;
  adminPassword?: string;
  receiptSchoolName?: string;
  receiptStyle?: 'classic' | 'modern' | 'minimal';
  receiptTemplate?: string;
  v2?: number;
  v3?: number;
}

export interface SchoolDB {
  students: Student[];
  teachers: Teacher[];
  classes: string[];
  madrasaClasses?: string[];
  madrasaClassTeachers?: Record<string, string>;
  batches: string[];
  periods: Record<string, PeriodEntry[]>;
  tt: Record<string, Record<number, PeriodEntry[]>>;
  att: AttendanceMap;
  madrasaAtt: AttendanceMap;
  tatt: TeacherAttendanceMap;
  fin: FinanceEntry[];
  marks: MonthlyMark[];
  examMarks: ExamMark[];
  madrasaExamMarks?: ExamMark[];
  notices: Notice[];
  leaves: LeaveRequest[];
  hol: Holiday[];
  profileRequests: ProfileRequest[];
  homework: HomeworkItem[];
  teacherSubmissionTasks: TeacherSubmissionTask[];
  teacherSubmissions: TeacherSubmission[];
  feeAdjustments: FeeAdjustment[];
  complaints: ComplaintItem[];
  settings: SchoolSettings;
  cls7?: number;
  bs4Removed?: number;
  tt7?: number;
  nb?: number;
}
