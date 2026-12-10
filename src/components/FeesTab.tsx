'use client';

import { useState, type FormEvent } from 'react';
import {
  feeBalance,
  feePaid,
  feeTotal,
  money,
  monthISO,
  resizeImageToDataURL,
  shortReceiptDate,
  todayISO,
  uid,
} from '@/lib/helpers';
import { ReceiptActions } from '@/components/ReceiptActions';
import {
  buildSchoolFeeReceiptHTML,
  openHtmlWindow,
} from '@/lib/printables';
import type { FinanceEntry, SchoolDB, SessionUser } from '@/types/school';

interface FeesTabProps {
  db: SchoolDB;
  me: SessionUser;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function FeesTab({ db, me, onUpdateDB, onToast }: FeesTabProps) {
  const isAdmin = me.role === 'admin';
  const activeStudents = (db.students || []).filter((s) => s.status !== 'Archived');
  const [mode, setMode] = useState<'credit' | 'debit'>('credit');
  const [clsFilter, setClsFilter] = useState('');
  const [sid, setSid] = useState(activeStudents[0]?.id || '');
  const [date, setDate] = useState(todayISO);
  const [feeMonth, setFeeMonth] = useState(monthISO);
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [desc, setDesc] = useState('');
  const [prevClsFilter, setPrevClsFilter] = useState('');
  const [prevMonthFilter, setPrevMonthFilter] = useState('');

  const [receiptSchoolName, setReceiptSchoolName] = useState(
    db.settings.receiptSchoolName || 'MARKAZ PUBLIC SCHOOL'
  );
  const [receiptStyle, setReceiptStyle] = useState<'classic' | 'modern' | 'minimal'>(
    db.settings.receiptStyle || 'classic'
  );

  if (me.role === 'student') {
    const myReceipts = (db.fin || [])
      .filter((x) => x.type === 'paid' && x.sid === me.id)
      .slice()
      .reverse();
    return (
      <>
        <h2 className="t">My Payment Receipts</h2>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Date</th>
                <th>Receipt No.</th>
                <th>Amount</th>
                <th />
              </tr>
              {myReceipts.length ? (
                myReceipts.map((x) => (
                  <tr key={x.id}>
                    <td>{shortReceiptDate(x.date)}</td>
                    <td>{x.receiptNo || '-'}</td>
                    <td>{money(x.amt)}</td>
                    <td>
                      <ReceiptActions db={db} me={me} tx={x} onToast={onToast} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="mut">
                    Nothing here yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  if (me.role !== 'admin' && me.role !== 'teacher') {
    return <h2 className="t">Fees</h2>;
  }

  const filteredStudents = clsFilter
    ? activeStudents.filter((s) => s.cls === clsFilter)
    : activeStudents;
  const selectedSid = filteredStudents.some((s) => s.id === sid)
    ? sid
    : filteredStudents[0]?.id || '';
  const selectedStudent = filteredStudents.find((s) => s.id === selectedSid);
  const selectedBalance = selectedStudent ? feeBalance(db, selectedStudent) : 0;

  async function handleFeeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedStudent) {
      onToast('Register a student first');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      onToast('Choose a valid date');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onToast('Enter a valid amount');
      return;
    }

    if (mode === 'debit') {
      const oldTotal = feeTotal(db, selectedStudent);
      const newTotal = oldTotal + amt;
      const dueEntry: FinanceEntry = {
        id: uid(),
        date,
        sid: selectedStudent.id,
        type: 'due',
        amt,
        desc: desc.trim() || 'Fee added',
        by: me.name,
        feeMonth: /^\d{4}-\d{2}$/.test(feeMonth) ? feeMonth : '',
      };
      await onUpdateDB((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === selectedStudent.id ? { ...st, feeTotal: newTotal } : st
        ),
        fin: [...prev.fin, dueEntry],
      }));
      setAmount('');
      setDesc('');
      onToast(`Debit saved. Fee added: ${money(amt)}`);
      return;
    }

    if (!/^\d{4}-\d{2}$/.test(feeMonth)) {
      onToast('Choose a valid fee month');
      return;
    }
    const pending = feeBalance(db, selectedStudent);
    if (pending <= 0) {
      onToast('This student has no pending fee balance');
      return;
    }
    if (amt > pending) {
      onToast('Payment is greater than the pending balance');
      return;
    }

    const prevPaid = feePaid(db, selectedStudent);
    const total = feeTotal(db, selectedStudent);
    const receiptNo = `MPS-${todayISO().replace(/-/g, '')}-${uid().toUpperCase()}`;
    const tx: FinanceEntry = {
      id: uid(),
      date,
      sid: selectedStudent.id,
      type: 'paid',
      amt,
      desc: desc.trim() || 'Monthly tuition fee',
      by: me.name,
      receiptNo,
      receiptName: selectedStudent.name.trim(),
      receiptPhone: selectedStudent.phone || '-',
      feeMonth,
      paymentMode,
      previouslyPaid: prevPaid,
      totalFeeAtPayment: total,
      paidAfter: prevPaid + amt,
      balanceAfter: Math.max(0, pending - amt),
    };

    await onUpdateDB((prev) => ({
      ...prev,
      fin: [...prev.fin, tx],
    }));

    const nextDb = { ...db, fin: [...db.fin, tx] };
    const html = buildSchoolFeeReceiptHTML(nextDb, tx);
    if (!openHtmlWindow(html, false)) {
      onToast('Credit saved. Allow pop-ups to print the receipt.');
    } else {
      onToast(`Credit saved. Receipt ${tx.receiptNo} created.`);
    }
    setAmount('');
    setDesc('');
  }

  async function handleSaveReceiptDesign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;
    const form = e.currentTarget;
    const templateInput = form.elements.namedItem('receiptTemplate') as HTMLInputElement | null;
    const logoInput = form.elements.namedItem('schoolLogo') as HTMLInputElement | null;
    const templateFile = templateInput?.files?.[0];
    const logoFile = logoInput?.files?.[0];
    let receiptTemplate = db.settings.receiptTemplate;
    let logo = db.settings.logo;

    if (templateFile) {
      try {
        receiptTemplate = await resizeImageToDataURL(templateFile, 1200, 0.9, true);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not save receipt design');
        return;
      }
    }
    if (logoFile) {
      try {
        logo = await resizeImageToDataURL(logoFile, 256, 0.75, true);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not save school logo');
        return;
      }
    }

    await onUpdateDB((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        receiptSchoolName: receiptSchoolName.trim() || 'MARKAZ PUBLIC SCHOOL',
        receiptStyle,
        receiptTemplate,
        logo,
      },
    }));
    form.reset();
    onToast('Receipt design saved');
  }

  async function handleRemoveReceiptTemplate() {
    if (!isAdmin) return;
    await onUpdateDB((prev) => {
      const nextSettings = { ...prev.settings };
      delete nextSettings.receiptTemplate;
      return { ...prev, settings: nextSettings };
    });
    onToast('Custom receipt design removed');
  }

  const pendingStudents = activeStudents.filter((st) => feeBalance(db, st) > 0);
  const pendingTotal = pendingStudents.reduce((acc, st) => acc + feeBalance(db, st), 0);

  const studentById = new Map((db.students || []).map((st) => [st.id, st]));
  const previousPayments = (db.fin || [])
    .filter((x) => {
      if (x.type !== 'paid') return false;
      const st = x.sid ? studentById.get(x.sid) : undefined;
      if (prevClsFilter && st?.cls !== prevClsFilter) return false;
      if (prevMonthFilter && (x.feeMonth || (x.date || '').slice(0, 7)) !== prevMonthFilter) {
        return false;
      }
      return true;
    })
    .slice()
    .reverse();
  const previousTotal = previousPayments.reduce((acc, x) => acc + (Number(x.amt) || 0), 0);

  return (
    <>
      <h2 className="t">Fees</h2>

      <div className="stats">
        <div className="stat">
          <b>{money(pendingTotal)}</b>
          <small>Total Pending</small>
        </div>
        <div className="stat">
          <b>{pendingStudents.length}</b>
          <small>Students with Pending Fees</small>
        </div>
      </div>

      <h3>Credit &amp; Debit Entry</h3>
      {!activeStudents.length && (
        <p className="mut">Register at least one student under Students before recording fees.</p>
      )}
      <form className="fm" onSubmit={handleFeeSubmit}>
        <div style={{ display: 'flex', gap: 8, flex: '1 1 100%', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={mode === 'credit' ? 'b' : 'x'}
            aria-pressed={mode === 'credit'}
            onClick={() => {
              setMode('credit');
              setAmount('');
            }}
          >
            Credit · Amount Received
          </button>
          <button
            type="button"
            className={mode === 'debit' ? 'b' : 'x'}
            aria-pressed={mode === 'debit'}
            onClick={() => {
              setMode('debit');
              setAmount('');
            }}
          >
            Debit · Add Fee
          </button>
        </div>
        <select
          value={clsFilter}
          onChange={(e) => {
            setClsFilter(e.target.value);
            setSid('');
            setAmount('');
          }}
          aria-label="Select class"
        >
          <option value="">All Classes</option>
          {(db.classes || []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={selectedSid}
          onChange={(e) => {
            setSid(e.target.value);
            setAmount('');
          }}
          disabled={!filteredStudents.length}
          aria-label="Select student"
          required
        >
          {filteredStudents.length ? (
            filteredStudents.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} · {st.cls || ''} · Pending {money(feeBalance(db, st))}
              </option>
            ))
          ) : (
            <option value="">
              {activeStudents.length ? 'No students in this class' : 'No students registered yet'}
            </option>
          )}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        <input type="month" value={feeMonth} onChange={(e) => setFeeMonth(e.target.value)} required />
        <input
          type="number"
          min="0.01"
          max={mode === 'credit' && selectedStudent ? Math.max(selectedBalance, 0.01) : undefined}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={mode === 'credit' ? 'Enter amount received (₹)' : 'Enter fee amount to add (₹)'}
          required
        />
        {mode === 'credit' && (
          <div style={{ flex: '1 1 180px' }}>
            <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank transfer">Bank transfer</option>
              <option value="Cheque">Cheque</option>
              <option value="Other">Other</option>
            </select>
          </div>
        )}
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Fee description / note (optional)"
        />
        <button className="b" type="submit" disabled={!selectedStudent}>
          {mode === 'credit' ? 'Save Credit & Print Receipt' : 'Save Debit'}
        </button>
      </form>

      {isAdmin && (
        <>
          <h3>Receipt Design</h3>
          <form className="fm" onSubmit={handleSaveReceiptDesign}>
            <div style={{ flex: '1 1 220px' }}>
              <small className="mut">School name on receipt</small>
              <input
                value={receiptSchoolName}
                onChange={(e) => setReceiptSchoolName(e.target.value)}
                placeholder="MARKAZ PUBLIC SCHOOL"
                required
              />
            </div>
            <div style={{ flex: '1 1 160px' }}>
              <small className="mut">Receipt style</small>
              <select
                value={receiptStyle}
                onChange={(e) =>
                  setReceiptStyle(e.target.value as 'classic' | 'modern' | 'minimal')
                }
                aria-label="Receipt style"
              >
                <option value="classic">Classic</option>
                <option value="modern">Modern</option>
                <option value="minimal">Minimal</option>
              </select>
            </div>
            <div style={{ flex: '1 1 220px' }}>
              <small className="mut">Receipt logo (PNG or JPG)</small>
              <input type="file" name="schoolLogo" accept="image/png,image/jpeg,image/webp" />
            </div>
            <div style={{ flex: '1 1 240px' }}>
              <small className="mut">Custom receipt header/template</small>
              <input
                type="file"
                name="receiptTemplate"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Upload your own receipt design"
              />
            </div>
            <button className="b" style={{ alignSelf: 'end' }}>
              Save Receipt Design
            </button>
          </form>
          {db.settings.receiptTemplate && (
            <div className="fm" style={{ alignItems: 'center' }}>
              <span className="mut">Custom receipt design uploaded.</span>
              <button type="button" className="x" onClick={handleRemoveReceiptTemplate}>
                Remove custom receipt design
              </button>
            </div>
          )}
        </>
      )}

      <h3>Pending Fees</h3>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Student Name</th>
              <th>Class</th>
              <th>Total Fee</th>
              <th>Paid</th>
              <th>Pending</th>
              <th>Payment Receipts</th>
            </tr>
            {pendingStudents.length ? (
              pendingStudents.map((st) => {
                const receipts = (db.fin || [])
                  .filter((x) => x.type === 'paid' && x.sid === st.id)
                  .slice()
                  .reverse();
                return (
                  <tr key={st.id}>
                    <td>{st.name}</td>
                    <td>{st.cls || '-'}</td>
                    <td>{money(feeTotal(db, st))}</td>
                    <td>{money(feePaid(db, st))}</td>
                    <td>{money(feeBalance(db, st))}</td>
                    <td>
                      {receipts.length ? (
                        receipts.map((x) => (
                          <div key={x.id} style={{ margin: '4px 0', whiteSpace: 'nowrap' }}>
                            <small>{x.receiptNo || 'Receipt'}</small>
                            <br />
                            <ReceiptActions db={db} me={me} tx={x} onToast={onToast} />
                          </div>
                        ))
                      ) : (
                        <span className="mut">No receipts</span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="mut">
                  No pending fees.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h3>Previous Fees</h3>
      <div className="fm">
        <select
          value={prevClsFilter}
          onChange={(e) => setPrevClsFilter(e.target.value)}
          aria-label="Filter previous fees by class"
        >
          <option value="">All Classes</option>
          {db.classes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="month"
          value={prevMonthFilter}
          onChange={(e) => setPrevMonthFilter(e.target.value)}
          aria-label="Filter previous fees by month"
        />
        {prevMonthFilter && (
          <button type="button" className="out" onClick={() => setPrevMonthFilter('')}>
            All Months
          </button>
        )}
      </div>
      <div className="stats">
        <div className="stat">
          <b>{money(previousTotal)}</b>
          <small>Total Previous Fees Collected</small>
        </div>
        <div className="stat">
          <b>{previousPayments.length}</b>
          <small>Total Payments</small>
        </div>
      </div>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Date</th>
              <th>Student Name</th>
              <th>Class</th>
              <th>Month</th>
              <th>Mode</th>
              <th>Amount</th>
              <th>Receipt</th>
            </tr>
            {previousPayments.length ? (
              previousPayments.map((x) => {
                const st = x.sid ? studentById.get(x.sid) : undefined;
                return (
                  <tr key={x.id}>
                    <td>{shortReceiptDate(x.date)}</td>
                    <td>{st?.name || '-'}</td>
                    <td>{st?.cls || '-'}</td>
                    <td>{x.feeMonth || '-'}</td>
                    <td>{x.paymentMode || 'Cash'}</td>
                    <td>{money(x.amt)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <small>{x.receiptNo || '-'}</small>
                      <br />
                      <ReceiptActions db={db} me={me} tx={x} onToast={onToast} />
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="mut">
                  No previous fees recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
