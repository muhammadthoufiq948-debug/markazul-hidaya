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
import {
  buildSchoolFeeReceiptHTML,
  downloadHtmlFile,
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
  const [sid, setSid] = useState(activeStudents[0]?.id || '');
  const [date, setDate] = useState(todayISO);
  const [feeMonth, setFeeMonth] = useState(monthISO);
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [desc, setDesc] = useState('');

  const [receiptSchoolName, setReceiptSchoolName] = useState(
    db.settings.receiptSchoolName || 'MARKAZ PUBLIC SCHOOL'
  );
  const [receiptStyle, setReceiptStyle] = useState<'classic' | 'modern' | 'minimal'>(
    db.settings.receiptStyle || 'classic'
  );
  const [adjSid, setAdjSid] = useState(activeStudents[0]?.id || '');
  const [adjDirection, setAdjDirection] = useState<'add' | 'reduce'>('add');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjNote, setAdjNote] = useState('');

  function ReceiptActionButtons({ tx }: { tx: FinanceEntry }) {
    return (
      <span style={{ whiteSpace: 'nowrap' }}>
        <button type="button" className="b" onClick={() => handleReceiptAction(tx, 'show')}>
          Show
        </button>{' '}
        <button type="button" className="b" onClick={() => handleReceiptAction(tx, 'print')}>
          Print
        </button>{' '}
        <button type="button" className="b" onClick={() => handleReceiptAction(tx, 'download')}>
          Download
        </button>
      </span>
    );
  }

  function handleReceiptAction(tx: FinanceEntry, action: 'show' | 'print' | 'download') {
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
                      <ReceiptActionButtons tx={x} />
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

  const selectedSid = activeStudents.some((s) => s.id === sid) ? sid : activeStudents[0]?.id || '';
  const selectedStudent = activeStudents.find((s) => s.id === selectedSid);
  const selectedBalance = selectedStudent ? feeBalance(db, selectedStudent) : 0;

  async function handleFeeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedStudent) {
      onToast('Choose a student');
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

  async function handleFeeAdjustment(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    const targetSid = activeStudents.some((s) => s.id === adjSid) ? adjSid : activeStudents[0]?.id || '';
    const targetStudent = activeStudents.find((s) => s.id === targetSid);
    if (!targetStudent) {
      onToast('Choose a student');
      return;
    }
    const amt = Number(adjAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onToast('Enter a valid amount');
      return;
    }
    const currentTotal = feeTotal(db, targetStudent);
    const paid = feePaid(db, targetStudent);
    if (adjDirection === 'reduce' && amt > Math.max(0, currentTotal - paid)) {
      onToast('Cannot reduce the total below the amount already paid');
      return;
    }
    const nextTotal = adjDirection === 'add' ? currentTotal + amt : currentTotal - amt;

    await onUpdateDB((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === targetStudent.id ? { ...st, feeTotal: nextTotal } : st
      ),
      feeAdjustments: [
        ...(prev.feeAdjustments || []),
        {
          id: uid(),
          sid: targetStudent.id,
          date: todayISO(),
          direction: adjDirection,
          amount: amt,
          note: adjNote.trim() || (adjDirection === 'add' ? 'Fee increase' : 'Discount'),
          by: me.name,
        },
      ],
    }));
    setAdjAmount('');
    setAdjNote('');
    onToast(adjDirection === 'add' ? 'Fee increased successfully' : 'Fee reduced / discount applied');
  }

  const pendingStudents = activeStudents.filter((st) => feeBalance(db, st) > 0);
  const pendingTotal = pendingStudents.reduce((acc, st) => acc + feeBalance(db, st), 0);
  const allPaidReceipts = (db.fin || []).filter((x) => x.type === 'paid').slice().reverse();
  const studentById = new Map(db.students.map((st) => [st.id, st]));

  return (
    <>
      <h2 className="t">Fees</h2>
      {activeStudents.length ? (
        <form className="fm" onSubmit={handleFeeSubmit}>
          <div style={{ display: 'flex', gap: 8, flex: '1 1 100%' }}>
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
            value={selectedSid}
            onChange={(e) => {
              setSid(e.target.value);
              setAmount('');
            }}
            required
          >
            {activeStudents.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} · {st.cls || ''} · Pending {money(feeBalance(db, st))}
              </option>
            ))}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <input type="month" value={feeMonth} onChange={(e) => setFeeMonth(e.target.value)} required />
          <input
            type="number"
            min="0.01"
            max={mode === 'credit' ? Math.max(selectedBalance, 0.01) : undefined}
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
          <button className="b" type="submit">
            {mode === 'credit' ? 'Save Credit & Print Receipt' : 'Save Debit'}
          </button>
        </form>
      ) : (
        <p className="mut">No students registered.</p>
      )}

      {isAdmin && (
        <>
          <h3>Fee Increase / Discount</h3>
          {activeStudents.length ? (
            <form className="fm" onSubmit={handleFeeAdjustment}>
              <select
                value={activeStudents.some((s) => s.id === adjSid) ? adjSid : activeStudents[0]?.id || ''}
                onChange={(e) => setAdjSid(e.target.value)}
                required
              >
                {activeStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} · {st.cls || ''} · Total {money(feeTotal(db, st))} · Pending{' '}
                    {money(feeBalance(db, st))}
                  </option>
                ))}
              </select>
              <select
                value={adjDirection}
                onChange={(e) => setAdjDirection(e.target.value as 'add' | 'reduce')}
              >
                <option value="add">Increase Fee (+)</option>
                <option value="reduce">Reduce / Discount (-)</option>
              </select>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={adjAmount}
                onChange={(e) => setAdjAmount(e.target.value)}
                placeholder="Adjustment amount (₹)"
                required
              />
              <input
                value={adjNote}
                onChange={(e) => setAdjNote(e.target.value)}
                placeholder="Reason / note (optional)"
              />
              <button className="b" type="submit">
                Apply Adjustment
              </button>
            </form>
          ) : (
            <p className="mut">Register students first.</p>
          )}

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
                            <ReceiptActionButtons tx={x} />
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
                  Nothing here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h3>All Payment Receipts</h3>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Date</th>
              <th>Receipt No.</th>
              <th>Student</th>
              <th>Class</th>
              <th>Amount</th>
              <th>Mode</th>
              <th>Note</th>
              <th>Actions</th>
            </tr>
            {allPaidReceipts.length ? (
              allPaidReceipts.map((tx) => {
                const st = studentById.get(tx.sid);
                return (
                  <tr key={tx.id}>
                    <td>{shortReceiptDate(tx.date)}</td>
                    <td>{tx.receiptNo || '-'}</td>
                    <td>{tx.receiptName || st?.name || '(removed)'}</td>
                    <td>{st?.cls || '-'}</td>
                    <td>{money(tx.amt)}</td>
                    <td>{tx.paymentMode || 'Cash'}</td>
                    <td>{tx.desc || '-'}</td>
                    <td>
                      <ReceiptActionButtons tx={tx} />
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={8} className="mut">
                  No payment receipts saved yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
