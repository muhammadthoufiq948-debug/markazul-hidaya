'use client';

import {
  buildSchoolFeeReceiptHTML,
  downloadHtmlFile,
  openHtmlWindow,
} from '@/lib/printables';
import type { FinanceEntry, SchoolDB, SessionUser } from '@/types/school';

interface ReceiptActionsProps {
  db: SchoolDB;
  me: SessionUser;
  tx: FinanceEntry;
  onToast: (msg: string) => void;
}

export function ReceiptActions({ db, me, tx, onToast }: ReceiptActionsProps) {
  function handleAction(action: 'show' | 'print' | 'download') {
    if (me.role === 'student' && tx.sid !== me.id) {
      onToast('You can only access your own receipts');
      return;
    }
    const html = buildSchoolFeeReceiptHTML(db, tx);
    if (!html) {
      onToast('Receipt not found');
      return;
    }
    if (action === 'download') {
      const fname = `${String(tx.receiptNo || 'fee-receipt').replace(/[^a-z0-9_-]/gi, '_')}.html`;
      downloadHtmlFile(html, fname);
      return;
    }
    if (!openHtmlWindow(html, action === 'print')) {
      onToast('Please allow pop-ups to open the receipt');
    }
  }

  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      <button type="button" className="b" onClick={() => handleAction('show')}>
        Show
      </button>{' '}
      <button type="button" className="b" onClick={() => handleAction('print')}>
        Print
      </button>{' '}
      <button type="button" className="b" onClick={() => handleAction('download')}>
        Download
      </button>
    </span>
  );
}
