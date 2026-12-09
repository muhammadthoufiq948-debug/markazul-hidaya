'use client';

import { useState } from 'react';
import { ReceiptActions } from '@/components/ReceiptActions';
import { money, shortReceiptDate } from '@/lib/helpers';
import type { SchoolDB, SessionUser } from '@/types/school';

interface ReceiptsTabProps {
  db: SchoolDB;
  me: SessionUser;
  onToast: (msg: string) => void;
}

export function ReceiptsTab({ db, me, onToast }: ReceiptsTabProps) {
  const [query, setQuery] = useState('');
  const [clsFilter, setClsFilter] = useState('');

  const studentById = new Map((db.students || []).map((st) => [st.id, st]));
  const paidReceipts = (db.fin || [])
    .filter((x) => x.type === 'paid' && (me.role !== 'student' || x.sid === me.id))
    .slice()
    .reverse()
    .filter((tx) => {
      const st = studentById.get(tx.sid);
      if (clsFilter && st?.cls !== clsFilter) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        String(tx.receiptNo || '').toLowerCase().includes(q) ||
        String(tx.receiptName || st?.name || '').toLowerCase().includes(q) ||
        String(tx.desc || '').toLowerCase().includes(q)
      );
    });

  return (
    <>
      <h2 className="t">{me.role === 'student' ? 'My Receipts' : 'Receipts'}</h2>

      <div className="fm">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by receipt no., student name, or note"
        />
        {me.role !== 'student' && (
          <select value={clsFilter} onChange={(e) => setClsFilter(e.target.value)}>
            <option value="">All classes</option>
            {(db.classes || []).map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="b" onClick={() => window.print()}>
          Print List
        </button>
      </div>

      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Date</th>
              <th>Receipt No.</th>
              {me.role !== 'student' && <th>Student</th>}
              {me.role !== 'student' && <th>Class</th>}
              <th>Amount</th>
              <th>Mode</th>
              <th>Actions</th>
            </tr>
            {paidReceipts.length ? (
              paidReceipts.map((tx) => {
                const st = studentById.get(tx.sid);
                return (
                  <tr key={tx.id}>
                    <td>{shortReceiptDate(tx.date)}</td>
                    <td>{tx.receiptNo || '-'}</td>
                    {me.role !== 'student' && (
                      <td>{tx.receiptName || st?.name || '(removed)'}</td>
                    )}
                    {me.role !== 'student' && <td>{st?.cls || '-'}</td>}
                    <td>{money(tx.amt)}</td>
                    <td>{tx.paymentMode || 'Cash'}</td>
                    <td>
                      <ReceiptActions db={db} me={me} tx={tx} onToast={onToast} />
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={me.role === 'student' ? 5 : 7} className="mut">
                  No receipts found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
