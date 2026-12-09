'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  DAYS,
  dayPeriods,
  holOn,
  resizeImageToDataURL,
  teacherAssignedClasses,
  todayISO,
  uid,
} from '@/lib/helpers';
import type { AttendanceMap, PeriodEntry, SchoolDB, SessionUser, Teacher } from '@/types/school';

interface TeachersTabProps {
  db: SchoolDB;
  portal?: 'school' | 'madrasa';
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

function renameClassKeyMap<T>(
  map: Record<string, T> | undefined,
  oldCls: string,
  nextCls: string
): Record<string, T> {
  const result: Record<string, T> = {};
  const prefix = `${oldCls}|`;
  for (const key of Object.keys(map || {})) {
    const nextKey = key.startsWith(prefix) ? `${nextCls}|${key.slice(prefix.length)}` : key;
    result[nextKey] = map![key];
  }
  return result;
}

function assignTeacherMadrasaClass(
  prev: SchoolDB,
  tid: string,
  nextCls: string
): { madrasaClassTeachers: Record<string, string>; teachers: Teacher[] } {
  const nextMap = { ...(prev.madrasaClassTeachers || {}) };
  for (const key of Object.keys(nextMap)) {
    if (nextMap[key] === tid && key !== nextCls) {
      delete nextMap[key];
    }
  }
  if (nextCls) nextMap[nextCls] = tid;

  return {
    madrasaClassTeachers: nextMap,
    teachers: prev.teachers.map((t) => {
      if (t.id === tid) return { ...t, madrasaClass: nextCls };
      if (nextCls && t.madrasaClass === nextCls && t.id !== tid) {
        return { ...t, madrasaClass: '' };
      }
      return t;
    }),
  };
}

export function TeachersTab({ db, portal = 'school', onUpdateDB, onToast }: TeachersTabProps) {
  const isMadrasa = portal === 'madrasa';
  const visibleTeachers = (db.teachers || []).filter(
    (t) => (t.category || 'school') === portal
  );
  const madrasaClasses = db.madrasaClasses || [];
  const madrasaClassTeachers = db.madrasaClassTeachers || {};
  const [newMadrasaClass, setNewMadrasaClass] = useState('');
  const [selectedMadrasaCls, setSelectedMadrasaCls] = useState(madrasaClasses[0] || '');
  const activeMadrasaCls = madrasaClasses.includes(selectedMadrasaCls)
    ? selectedMadrasaCls
    : madrasaClasses[0] || '';
  const [madrasaTeacherId, setMadrasaTeacherId] = useState(
    (activeMadrasaCls && madrasaClassTeachers[activeMadrasaCls]) || ''
  );
  const [editingMadrasaCls, setEditingMadrasaCls] = useState<string | null>(null);
  const [editMadrasaClsName, setEditMadrasaClsName] = useState('');
  const [editMadrasaTeacherId, setEditMadrasaTeacherId] = useState('');
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [editTeacherForm, setEditTeacherForm] = useState({
    name: '',
    phone: '',
    email: '',
    pw: '',
    madrasaClass: '',
    gender: '',
    dob: '',
    address: '',
  });

  useEffect(() => {
    setMadrasaTeacherId((activeMadrasaCls && madrasaClassTeachers[activeMadrasaCls]) || '');
  }, [activeMadrasaCls, db.madrasaClassTeachers]);

  async function handleAddTeacher(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const getStr = (k: string) => String(fd.get(k) || '').trim();
    const email = getStr('email');

    if (db.teachers.some((t) => t.email.toLowerCase() === email.toLowerCase())) {
      onToast('This email is already registered');
      return;
    }

    const photoInput = form.elements.namedItem('photo') as HTMLInputElement | null;
    const photoFile = photoInput?.files?.[0];
    let photo = '';
    if (photoFile) {
      try {
        photo = await resizeImageToDataURL(photoFile, 160, 0.7);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Invalid photo');
        return;
      }
    }

    const assignedMadrasaCls = isMadrasa ? getStr('madrasaClass') : '';
    const teacher: Teacher = {
      id: uid(),
      name: getStr('name'),
      phone: getStr('phone'),
      email,
      pw: getStr('pw'),
      gender: getStr('gender'),
      dob: getStr('dob'),
      address: getStr('address'),
      category: portal,
      madrasaClass: isMadrasa ? assignedMadrasaCls : undefined,
      photo,
    };

    await onUpdateDB((prev) => {
      const nextTeachers = [...prev.teachers, teacher];
      if (!isMadrasa || !assignedMadrasaCls) {
        return { ...prev, teachers: nextTeachers };
      }
      return {
        ...prev,
        ...assignTeacherMadrasaClass(
          { ...prev, teachers: nextTeachers },
          teacher.id,
          assignedMadrasaCls
        ),
      };
    });
    form.reset();
    onToast(isMadrasa ? 'Madrasa teacher registered' : 'Teacher registered');
  }

  async function handleMadrasaClassChange(tid: string, madrasaClass: string) {
    await onUpdateDB((prev) => ({
      ...prev,
      ...assignTeacherMadrasaClass(prev, tid, madrasaClass),
    }));
    onToast('Madrasa class updated');
  }

  function startEditTeacher(t: Teacher) {
    setEditingTeacherId(t.id);
    setEditTeacherForm({
      name: t.name || '',
      phone: t.phone || '',
      email: t.email || '',
      pw: '',
      madrasaClass: t.madrasaClass || '',
      gender: t.gender || '',
      dob: t.dob || '',
      address: t.address || '',
    });
  }

  async function handleSaveEditTeacher(tid: string) {
    const name = editTeacherForm.name.trim();
    const email = editTeacherForm.email.trim();
    if (!name || !email) {
      onToast('Name and email are required');
      return;
    }
    if (db.teachers.some((t) => t.id !== tid && t.email.toLowerCase() === email.toLowerCase())) {
      onToast('This email is already registered');
      return;
    }

    await onUpdateDB((prev) => {
      const updatedTeachers = prev.teachers.map((t) =>
        t.id === tid
          ? {
              ...t,
              name,
              phone: editTeacherForm.phone.trim(),
              email,
              pw: editTeacherForm.pw.trim() || t.pw,
              gender: editTeacherForm.gender,
              dob: editTeacherForm.dob,
              address: editTeacherForm.address.trim(),
              madrasaClass: isMadrasa ? editTeacherForm.madrasaClass : t.madrasaClass,
            }
          : t
      );
      if (!isMadrasa) {
        return { ...prev, teachers: updatedTeachers };
      }
      return {
        ...prev,
        ...assignTeacherMadrasaClass(
          { ...prev, teachers: updatedTeachers },
          tid,
          editTeacherForm.madrasaClass
        ),
      };
    });

    setEditingTeacherId(null);
    onToast(isMadrasa ? 'Madrasa teacher updated' : 'Teacher updated');
  }

  async function handleAddMadrasaClass(e: FormEvent) {
    e.preventDefault();
    const cn = newMadrasaClass.trim();
    if (!cn) {
      onToast('Enter a Madrasa class name');
      return;
    }
    if (madrasaClasses.some((c) => c.toLowerCase() === cn.toLowerCase())) {
      onToast('Madrasa class already exists');
      return;
    }
    await onUpdateDB((prev) => ({
      ...prev,
      madrasaClasses: [...(prev.madrasaClasses || []), cn],
    }));
    setSelectedMadrasaCls(cn);
    setNewMadrasaClass('');
    onToast('Madrasa class added');
  }

  async function handleSaveMadrasaClassTeacher(e: FormEvent) {
    e.preventDefault();
    if (!activeMadrasaCls) {
      onToast('Add a Madrasa class first');
      return;
    }
    await onUpdateDB((prev) => {
      const nextMap = { ...(prev.madrasaClassTeachers || {}) };
      if (madrasaTeacherId) nextMap[activeMadrasaCls] = madrasaTeacherId;
      else delete nextMap[activeMadrasaCls];
      return {
        ...prev,
        madrasaClassTeachers: nextMap,
        teachers: prev.teachers.map((t) => {
          if (t.id === madrasaTeacherId) return { ...t, madrasaClass: activeMadrasaCls };
          if (t.madrasaClass === activeMadrasaCls && t.id !== madrasaTeacherId) {
            return { ...t, madrasaClass: '' };
          }
          return t;
        }),
      };
    });
    onToast(
      madrasaTeacherId
        ? `Madrasa class teacher saved for ${activeMadrasaCls}`
        : `Madrasa class teacher cleared for ${activeMadrasaCls}`
    );
  }

  async function handleSaveEditMadrasaClass(oldCls: string) {
    const nextCls = editMadrasaClsName.trim();
    if (!nextCls) {
      onToast('Enter a Madrasa class name');
      return;
    }
    if (
      nextCls.toLowerCase() !== oldCls.toLowerCase() &&
      madrasaClasses.some((c) => c !== oldCls && c.toLowerCase() === nextCls.toLowerCase())
    ) {
      onToast('Madrasa class already exists');
      return;
    }

    const renamed = nextCls !== oldCls;
    await onUpdateDB((prev) => {
      const nextMap = { ...(prev.madrasaClassTeachers || {}) };
      if (renamed) delete nextMap[oldCls];
      if (editMadrasaTeacherId) nextMap[nextCls] = editMadrasaTeacherId;
      else delete nextMap[nextCls];

      return {
        ...prev,
        madrasaClasses: (prev.madrasaClasses || []).map((c) => (c === oldCls ? nextCls : c)),
        madrasaClassTeachers: nextMap,
        teachers: prev.teachers.map((t) => {
          if (t.id === editMadrasaTeacherId) return { ...t, madrasaClass: nextCls };
          if (t.madrasaClass === oldCls || (t.madrasaClass === nextCls && t.id !== editMadrasaTeacherId)) {
            return { ...t, madrasaClass: '' };
          }
          return t;
        }),
        students: renamed
          ? prev.students.map((st) =>
              st.madrasaCls === oldCls ? { ...st, madrasaCls: nextCls } : st
            )
          : prev.students,
        madrasaAtt: renamed ? renameClassKeyMap(prev.madrasaAtt, oldCls, nextCls) : prev.madrasaAtt,
      };
    });

    if (activeMadrasaCls === oldCls) setSelectedMadrasaCls(nextCls);
    setEditingMadrasaCls(null);
    onToast('Madrasa class updated');
  }

  async function handleRemoveMadrasaClass(cls: string) {
    if (db.students.some((s) => s.madrasaCls === cls)) {
      onToast('Move or remove students in this Madrasa class first');
      return;
    }
    if (!window.confirm(`Remove Madrasa class ${cls}?`)) return;
    await onUpdateDB((prev) => {
      const nextMap = { ...(prev.madrasaClassTeachers || {}) };
      delete nextMap[cls];
      return {
        ...prev,
        madrasaClasses: (prev.madrasaClasses || []).filter((c) => c !== cls),
        madrasaClassTeachers: nextMap,
        teachers: prev.teachers.map((t) =>
          t.madrasaClass === cls ? { ...t, madrasaClass: '' } : t
        ),
      };
    });
    if (activeMadrasaCls === cls) {
      setSelectedMadrasaCls(madrasaClasses.find((c) => c !== cls) || '');
    }
    onToast('Madrasa class removed');
  }

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>, tid: string) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const photo = await resizeImageToDataURL(file, 160, 0.7);
      await onUpdateDB((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => (t.id === tid ? { ...t, photo } : t)),
      }));
      onToast('Photo updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update photo');
    }
  }

  async function handleRemoveTeacher(tid: string) {
    if (!window.confirm('Remove this teacher?')) return;
    await onUpdateDB((prev) => {
      const nextMap = { ...(prev.madrasaClassTeachers || {}) };
      for (const key of Object.keys(nextMap)) {
        if (nextMap[key] === tid) delete nextMap[key];
      }
      return {
        ...prev,
        teachers: prev.teachers.filter((t) => t.id !== tid),
        madrasaClassTeachers: nextMap,
      };
    });
    if (editingTeacherId === tid) setEditingTeacherId(null);
  }

  return (
    <>
      <h2 className="t">{isMadrasa ? 'Madrasa Teachers' : 'Teachers'}</h2>
      <form className="fm" onSubmit={handleAddTeacher}>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">{isMadrasa ? 'Madrasa teacher name' : 'Teacher name'}</small>
          <input name="name" required />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Photo</small>
          <input type="file" name="photo" accept="image/*" />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Phone number</small>
          <input name="phone" type="tel" inputMode="tel" />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Email (login ID)</small>
          <input name="email" type="email" required />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Login password</small>
          <input name="pw" type="password" required />
        </div>
        {isMadrasa && (
          <div style={{ flex: '1 1 170px' }}>
            <small className="mut">Madrasa class (optional)</small>
            <select name="madrasaClass" defaultValue="">
              <option value="">Not assigned</option>
              {madrasaClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        )}
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Gender</small>
          <select name="gender">
            <option value="">Select gender</option>
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </select>
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Date of birth</small>
          <input name="dob" type="date" />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Address</small>
          <textarea name="address" rows={2} />
        </div>
        <button className="b" style={{ alignSelf: 'end' }}>
          {isMadrasa ? 'Register Madrasa Teacher' : 'Register Teacher'}
        </button>
      </form>

      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Photo</th>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              {isMadrasa && <th>Madrasa Class</th>}
              <th>Gender</th>
              <th>Date of birth</th>
              <th>Address</th>
              <th>Change photo</th>
              <th />
            </tr>
            {visibleTeachers.length ? (
              visibleTeachers.map((t) => {
                const isEditing = editingTeacherId === t.id;
                return (
                  <tr key={t.id}>
                    <td>
                      <span className="av" style={{ width: 44, height: 44, fontSize: '1.2rem' }}>
                        {t.photo ? <img src={t.photo} alt="" /> : t.name.charAt(0)}
                      </span>
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          value={editTeacherForm.name}
                          onChange={(e) =>
                            setEditTeacherForm((f) => ({ ...f, name: e.target.value }))
                          }
                          aria-label="Edit teacher name"
                        />
                      ) : (
                        t.name
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="tel"
                          inputMode="tel"
                          value={editTeacherForm.phone}
                          onChange={(e) =>
                            setEditTeacherForm((f) => ({ ...f, phone: e.target.value }))
                          }
                          aria-label="Edit teacher phone"
                        />
                      ) : (
                        t.phone || '-'
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <>
                          <input
                            type="email"
                            value={editTeacherForm.email}
                            onChange={(e) =>
                              setEditTeacherForm((f) => ({ ...f, email: e.target.value }))
                            }
                            aria-label="Edit teacher email"
                          />
                          <input
                            type="password"
                            value={editTeacherForm.pw}
                            onChange={(e) =>
                              setEditTeacherForm((f) => ({ ...f, pw: e.target.value }))
                            }
                            placeholder="New password (optional)"
                            style={{ marginTop: 6 }}
                            aria-label="Edit teacher password"
                          />
                        </>
                      ) : (
                        t.email
                      )}
                    </td>
                    {isMadrasa && (
                      <td>
                        {isEditing ? (
                          <select
                            value={editTeacherForm.madrasaClass}
                            onChange={(e) =>
                              setEditTeacherForm((f) => ({ ...f, madrasaClass: e.target.value }))
                            }
                            aria-label={`Edit Madrasa class for ${t.name}`}
                          >
                            <option value="">Not assigned</option>
                            {madrasaClasses.map((cls) => (
                              <option key={cls} value={cls}>
                                {cls}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <select
                            value={t.madrasaClass || ''}
                            onChange={(e) => void handleMadrasaClassChange(t.id, e.target.value)}
                            aria-label={`Madrasa class for ${t.name}`}
                          >
                            <option value="">Not assigned</option>
                            {madrasaClasses.map((cls) => (
                              <option key={cls} value={cls}>
                                {cls}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                    )}
                    <td>
                      {isEditing ? (
                        <select
                          value={editTeacherForm.gender}
                          onChange={(e) =>
                            setEditTeacherForm((f) => ({ ...f, gender: e.target.value }))
                          }
                          aria-label="Edit teacher gender"
                        >
                          <option value="">Select gender</option>
                          <option>Male</option>
                          <option>Female</option>
                          <option>Other</option>
                        </select>
                      ) : (
                        t.gender || '-'
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="date"
                          value={editTeacherForm.dob}
                          onChange={(e) =>
                            setEditTeacherForm((f) => ({ ...f, dob: e.target.value }))
                          }
                          aria-label="Edit teacher date of birth"
                        />
                      ) : (
                        t.dob || '-'
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <textarea
                          rows={2}
                          value={editTeacherForm.address}
                          onChange={(e) =>
                            setEditTeacherForm((f) => ({ ...f, address: e.target.value }))
                          }
                          aria-label="Edit teacher address"
                        />
                      ) : (
                        t.address || '-'
                      )}
                    </td>
                    <td>
                      <input type="file" accept="image/*" onChange={(e) => handlePhotoChange(e, t.id)} />
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            className="b"
                            onClick={() => void handleSaveEditTeacher(t.id)}
                          >
                            Save
                          </button>{' '}
                          <button
                            type="button"
                            className="x"
                            onClick={() => setEditingTeacherId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="b"
                            onClick={() => startEditTeacher(t)}
                          >
                            Edit
                          </button>{' '}
                          <button
                            type="button"
                            className="x"
                            onClick={() => handleRemoveTeacher(t.id)}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={isMadrasa ? 10 : 9} className="mut">
                  Nothing here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isMadrasa && (
        <>
          <h3>Madrasa Classes &amp; Class Teacher</h3>
          <form className="fm" onSubmit={handleAddMadrasaClass}>
            <input
              value={newMadrasaClass}
              onChange={(e) => setNewMadrasaClass(e.target.value)}
              placeholder="Enter Madrasa class name (e.g. Dars 1, Class 1)"
              required
            />
            <button className="b" type="submit">
              Add Madrasa Class
            </button>
          </form>

          <form className="fm" onSubmit={handleSaveMadrasaClassTeacher}>
            <select
              value={activeMadrasaCls}
              onChange={(e) => setSelectedMadrasaCls(e.target.value)}
              disabled={!madrasaClasses.length}
              aria-label="Madrasa class"
            >
              {madrasaClasses.length ? (
                madrasaClasses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))
              ) : (
                <option value="">No Madrasa classes added yet</option>
              )}
            </select>
            <select
              value={madrasaTeacherId}
              onChange={(e) => setMadrasaTeacherId(e.target.value)}
              disabled={!madrasaClasses.length}
              aria-label="Madrasa class teacher"
            >
              <option value="">Select Madrasa Class Teacher</option>
              {visibleTeachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button type="submit" className="b" disabled={!madrasaClasses.length}>
              Save Class Teacher
            </button>
          </form>

          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Madrasa Class</th>
                  <th>Class Teacher</th>
                  <th>Students</th>
                  <th />
                </tr>
                {madrasaClasses.length ? (
                  madrasaClasses.map((c) => {
                    const isEditing = editingMadrasaCls === c;
                    const assignedTid = madrasaClassTeachers[c] || '';
                    const teacherName =
                      db.teachers.find((t) => t.id === assignedTid)?.name || '-';
                    const studentCount = db.students.filter(
                      (s) => s.status !== 'Archived' && s.madrasaCls === c
                    ).length;
                    return (
                      <tr key={c}>
                        <td>
                          {isEditing ? (
                            <input
                              value={editMadrasaClsName}
                              onChange={(e) => setEditMadrasaClsName(e.target.value)}
                              aria-label="Edit Madrasa class name"
                            />
                          ) : (
                            c
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <select
                              value={editMadrasaTeacherId}
                              onChange={(e) => setEditMadrasaTeacherId(e.target.value)}
                              aria-label="Edit Madrasa class teacher"
                            >
                              <option value="">Select Madrasa Class Teacher</option>
                              {visibleTeachers.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            teacherName
                          )}
                        </td>
                        <td>{studentCount}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                className="b"
                                onClick={() => void handleSaveEditMadrasaClass(c)}
                              >
                                Save
                              </button>{' '}
                              <button
                                type="button"
                                className="x"
                                onClick={() => setEditingMadrasaCls(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="b"
                                onClick={() => {
                                  setEditingMadrasaCls(c);
                                  setEditMadrasaClsName(c);
                                  setEditMadrasaTeacherId(assignedTid);
                                }}
                              >
                                Edit
                              </button>{' '}
                              <button
                                type="button"
                                className="x"
                                onClick={() => void handleRemoveMadrasaClass(c)}
                              >
                                Remove
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="mut">
                      No Madrasa classes added yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

interface ClassesTabProps {
  db: SchoolDB;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function ClassesTab({ db, onUpdateDB, onToast }: ClassesTabProps) {
  const [selectedCls, setSelectedCls] = useState(db.classes[0] || '');
  const [newClassName, setNewClassName] = useState('');
  const [editingCls, setEditingCls] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState('');
  const [editTeacherId, setEditTeacherId] = useState('');

  const activeCls = db.classes.includes(selectedCls) ? selectedCls : db.classes[0] || '';
  const currentPeriod: PeriodEntry =
    (activeCls && (db.periods?.[activeCls]?.[0] || dayPeriods(db, activeCls, 0)[0])) || {};

  const [teacherId, setTeacherId] = useState(currentPeriod.t || '');

  useEffect(() => {
    const p =
      (activeCls && (db.periods?.[activeCls]?.[0] || dayPeriods(db, activeCls, 0)[0])) || {};
    setTeacherId(p.t || '');
  }, [activeCls, db]);

  function getClassTeacherId(cls: string): string {
    return db.periods?.[cls]?.[0]?.t || dayPeriods(db, cls, 0)[0]?.t || '';
  }

  function buildClassTeacherSchedule(tid: string) {
    const entry: PeriodEntry = tid ? { t: tid } : {};
    const allDays: Record<number, PeriodEntry[]> = {};
    for (let d = 0; d < 7; d++) {
      allDays[d] = tid ? [{ ...entry }] : [];
    }
    return {
      periodList: tid ? [{ ...entry }] : [],
      allDays,
    };
  }

  function renameAttendanceKeys(map: AttendanceMap | undefined, oldCls: string, nextCls: string): AttendanceMap {
    return renameClassKeyMap(map, oldCls, nextCls);
  }

  async function handleAddClass(e: FormEvent) {
    e.preventDefault();
    const cn = newClassName.trim();
    if (!cn) {
      onToast('Enter a class name');
      return;
    }
    if (db.classes.some((c) => c.toLowerCase() === cn.toLowerCase())) {
      onToast('Class already exists');
      return;
    }
    await onUpdateDB((prev) => ({ ...prev, classes: [...prev.classes, cn] }));
    setSelectedCls(cn);
    setNewClassName('');
    onToast('Class added');
  }

  async function handleSaveClassTeacher(e: FormEvent) {
    e.preventDefault();
    if (!activeCls) {
      onToast('Add a class first');
      return;
    }
    const { periodList, allDays } = buildClassTeacherSchedule(teacherId);
    await onUpdateDB((prev) => ({
      ...prev,
      periods: { ...prev.periods, [activeCls]: periodList },
      tt: {
        ...prev.tt,
        [activeCls]: allDays,
      },
    }));
    onToast(teacherId ? `Class teacher saved for ${activeCls}` : `Class teacher cleared for ${activeCls}`);
  }

  function startEditClass(cls: string) {
    setEditingCls(cls);
    setEditClassName(cls);
    setEditTeacherId(getClassTeacherId(cls));
  }

  async function handleSaveEditClass(oldCls: string) {
    const nextCls = editClassName.trim();
    if (!nextCls) {
      onToast('Enter a class name');
      return;
    }
    if (
      nextCls.toLowerCase() !== oldCls.toLowerCase() &&
      db.classes.some((c) => c !== oldCls && c.toLowerCase() === nextCls.toLowerCase())
    ) {
      onToast('Class already exists');
      return;
    }

    const { periodList, allDays } = buildClassTeacherSchedule(editTeacherId);
    const renamed = nextCls !== oldCls;

    await onUpdateDB((prev) => {
      const nextPeriods = { ...prev.periods };
      const nextTt = { ...prev.tt };
      if (renamed) {
        delete nextPeriods[oldCls];
        delete nextTt[oldCls];
      }
      nextPeriods[nextCls] = periodList;
      nextTt[nextCls] = allDays;

      return {
        ...prev,
        classes: prev.classes.map((c) => (c === oldCls ? nextCls : c)),
        periods: nextPeriods,
        tt: nextTt,
        students: renamed
          ? prev.students.map((st) => (st.cls === oldCls ? { ...st, cls: nextCls } : st))
          : prev.students,
        teachers: renamed
          ? prev.teachers.map((t) =>
              t.madrasaClass === oldCls ? { ...t, madrasaClass: nextCls } : t
            )
          : prev.teachers,
        homework: renamed
          ? (prev.homework || []).map((hw) => (hw.cls === oldCls ? { ...hw, cls: nextCls } : hw))
          : prev.homework,
        complaints: renamed
          ? (prev.complaints || []).map((c) => (c.cls === oldCls ? { ...c, cls: nextCls } : c))
          : prev.complaints,
        att: renamed ? renameAttendanceKeys(prev.att, oldCls, nextCls) : prev.att,
        madrasaAtt: renamed
          ? renameAttendanceKeys(prev.madrasaAtt, oldCls, nextCls)
          : prev.madrasaAtt,
      };
    });

    if (activeCls === oldCls) {
      setSelectedCls(nextCls);
    }
    setEditingCls(null);
    onToast('Class updated');
  }

  async function handleRemoveClass(cls: string) {
    if (db.students.some((s) => s.cls === cls)) {
      onToast('Move or remove the students of this class first');
      return;
    }
    if (db.classes.length < 2) {
      onToast('Keep at least one class');
      return;
    }
    if (!window.confirm(`Remove class ${cls}?`)) return;
    await onUpdateDB((prev) => {
      const nextPeriods = { ...prev.periods };
      const nextTt = { ...prev.tt };
      delete nextPeriods[cls];
      delete nextTt[cls];
      return {
        ...prev,
        classes: prev.classes.filter((c) => c !== cls),
        periods: nextPeriods,
        tt: nextTt,
      };
    });
    if (activeCls === cls) {
      setSelectedCls(db.classes.find((c) => c !== cls) || '');
    }
  }

  function classTeacherName(cls: string) {
    const tid = getClassTeacherId(cls);
    return db.teachers.find((t) => t.id === tid)?.name || '-';
  }

  return (
    <>
      <h2 className="t">Classes</h2>
      <form className="fm" onSubmit={handleAddClass}>
        <input
          value={newClassName}
          onChange={(e) => setNewClassName(e.target.value)}
          placeholder="Enter new class name (e.g. LKG A)"
          required
        />
        <button className="b">Add class</button>
      </form>

      <h3>Assign Class Teacher</h3>
      <form className="fm" onSubmit={handleSaveClassTeacher}>
        <select
          value={activeCls}
          onChange={(e) => setSelectedCls(e.target.value)}
          disabled={!db.classes.length}
          aria-label="Class"
        >
          {db.classes.length ? (
            db.classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))
          ) : (
            <option value="">No classes added yet</option>
          )}
        </select>
        <select
          value={teacherId}
          onChange={(e) => setTeacherId(e.target.value)}
          disabled={!db.classes.length}
          aria-label="Class teacher"
        >
          <option value="">Select Class Teacher</option>
          {db.teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button type="submit" className="b" disabled={!db.classes.length}>
          Save Class Teacher
        </button>
      </form>

      <h3>Classes overview</h3>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Class</th>
              <th>Class Teacher</th>
              <th>Students</th>
              <th />
            </tr>
            {db.classes.length ? (
              db.classes.map((c) => {
                const isEditing = editingCls === c;
                return (
                  <tr key={c}>
                    <td>
                      {isEditing ? (
                        <input
                          value={editClassName}
                          onChange={(e) => setEditClassName(e.target.value)}
                          aria-label="Edit class name"
                        />
                      ) : (
                        c
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          value={editTeacherId}
                          onChange={(e) => setEditTeacherId(e.target.value)}
                          aria-label="Edit class teacher"
                        >
                          <option value="">Select Class Teacher</option>
                          {db.teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        classTeacherName(c)
                      )}
                    </td>
                    <td>{db.students.filter((x) => x.cls === c).length}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            className="b"
                            onClick={() => void handleSaveEditClass(c)}
                          >
                            Save
                          </button>{' '}
                          <button
                            type="button"
                            className="x"
                            onClick={() => setEditingCls(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="b"
                            onClick={() => startEditClass(c)}
                          >
                            Edit
                          </button>{' '}
                          <button
                            type="button"
                            className="x"
                            onClick={() => void handleRemoveClass(c)}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={4} className="mut">
                  No classes added yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ClassesTimetableReadOnly({ db, me }: { db: SchoolDB; me: SessionUser }) {
  let classes: string[] = [];
  if (me.role === 'admin') {
    classes = [...(db.classes || [])];
  } else if (me.role === 'teacher') {
    classes = teacherAssignedClasses(db, me.id);
  } else {
    const st = db.students.find((s) => s.id === me.id);
    classes = st ? [st.cls] : [];
  }

  if (!classes.length) {
    return (
      <>
        <h2 className="t">Classes</h2>
        <p className="mut">No classes are assigned to your account yet.</p>
      </>
    );
  }

  return (
    <>
      <h2 className="t">Classes &amp; Class Teachers</h2>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Class</th>
              <th>Class Teacher</th>
              <th>Students</th>
            </tr>
            {classes.map((c) => {
              const tid = db.periods?.[c]?.[0]?.t || dayPeriods(db, c, 0)[0]?.t || '';
              const teacherName = db.teachers.find((t) => t.id === tid)?.name || '-';
              const count = db.students.filter((s) => s.status !== 'Archived' && s.cls === c).length;
              return (
                <tr key={c}>
                  <td>{c}</td>
                  <td>{teacherName}</td>
                  <td>{count}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

interface MyTimetableTabProps {
  db: SchoolDB;
  me: SessionUser;
  onGoAttendance: (cls: string, date: string, per: string) => void;
}

export function MyTimetableTab({ db, me, onGoAttendance }: MyTimetableTabProps) {
  const [pday, setPday] = useState(() => new Date().getDay());

  const dateForWeekday = (wd: number) => {
    const d = new Date();
    const z = (n: number) => ('0' + n).slice(-2);
    d.setDate(d.getDate() - ((d.getDay() - wd + 7) % 7));
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };

  const dt = dateForWeekday(pday);
  const isToday = dt === todayISO();
  const hl = holOn(db, dt);
  const now = new Date();
  const hm = `${('0' + now.getHours()).slice(-2)}:${('0' + now.getMinutes()).slice(-2)}`;
  const lab = new Date(dt + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const cards: { c: string; i: number; p: PeriodEntry }[] = [];
  for (const c of db.classes) {
    dayPeriods(db, c, pday).forEach((p, i) => {
      if (p && p.t === me.id) cards.push({ c, i, p });
    });
  }
  cards.sort((a, b) => (a.p.s || '99').localeCompare(b.p.s || '99') || a.i - b.i);

  return (
    <>
      <h2 className="t">My timetable</h2>
      <div className="fm" style={{ gap: 6 }}>
        {DAYS.map((n, i) => (
          <button
            key={n}
            type="button"
            className="out"
            style={{
              margin: 0,
              flex: '0 0 auto',
              ...(i === pday
                ? { background: 'var(--green)', color: '#fff', borderColor: 'var(--green)' }
                : {}),
            }}
            onClick={() => setPday(i)}
          >
            {n.slice(0, 3)}
            {i === new Date().getDay() ? ' •' : ''}
          </button>
        ))}
      </div>

      {!cards.length ? (
        <p className="mut">
          No periods for you on {DAYS[pday]}. The admin sets periods in Classes, and they will appear here.
        </p>
      ) : (
        cards.map((x) => {
          const isNow = isToday && x.p.s && x.p.e && hm >= x.p.s && hm <= x.p.e;
          const done = Boolean(
            db.att?.[`${x.c}|${dt}`] || db.att?.[`${x.c}|${dt}|p${x.i}`]
          );
          return (
            <div
              key={`${x.c}-${x.i}`}
              className="pcard"
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!hl) onGoAttendance(x.c, dt, '');
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !hl) {
                  e.preventDefault();
                  onGoAttendance(x.c, dt, '');
                }
              }}
            >
              <div className="pn">{x.i + 1}</div>
              <div className="pi">
                <b>{x.c}</b>
                <small>Class Teacher · {lab}</small>
              </div>
              <span className={`pb${isNow ? ' now' : ''}`}>
                {hl ? 'Holiday' : `${isNow ? 'Now · ' : ''}${done ? 'Attendance marked' : 'Take attendance'}`}
              </span>
            </div>
          );
        })
      )}
    </>
  );
}
