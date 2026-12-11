'use client';

import type { SchoolDB, SessionUser } from '@/types/school';
import { MarksTab, RankingsTab } from './AcademicsTab';

interface AcademicsTabProxyProps {
  mode: 'rankings' | 'marks' | 'madrasa-marks';
  db: SchoolDB;
  me: SessionUser;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function AcademicsTabProxy({ mode, db, me, onUpdateDB, onToast }: AcademicsTabProxyProps) {
  if (mode === 'rankings') {
    return <RankingsTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
  }
  return (
    <MarksTab
      key={mode}
      portal={mode === 'madrasa-marks' ? 'madrasa' : 'school'}
      db={db}
      me={me}
      onUpdateDB={onUpdateDB}
      onToast={onToast}
    />
  );
}
