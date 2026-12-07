
'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type PatientForm = {
  mrn: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  phone: string;
  email: string;
};

type AppointmentForm = {
  patientId: string;
  providerId: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  reason: string;
};

export default function Home() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [token, setToken] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [tab, setTab] = useState('overview');
  const [departments, setDepartments] = useState<any[]>([]);
const [providers, setProviders] = useState<any[]>([]);

const [departmentForm, setDepartmentForm] = useState({
  name: '',
  description: ''
});

const [providerForm, setProviderForm] = useState({
  departmentId: '',
  specialty: ''
});

const [scheduleForm, setScheduleForm] = useState({
  providerId: '',
  weekday: '1',
  startTime: '09:00',
  endTime: '17:00',
  timezone: 'Asia/Kolkata'
});
  const [patientForm, setPatientForm] = useState<PatientForm>({
    mrn: '',
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    phone: '',
    email: ''
  });

  const [appointmentForm, setAppointmentForm] =
    useState<AppointmentForm>({
      patientId: '',
      providerId: '',
      startsAt: '',
      endsAt: '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      reason: ''
    });

  useEffect(() => {
    const savedToken = localStorage.getItem('accessToken');

    if (savedToken) {
      setToken(savedToken);

      api('/me', {}, savedToken)
        .then(setUser)
        .catch(() => {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          setToken('');
        });
    }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');

    try {
      const data = await api(
        `/auth/${mode === 'login' ? 'login' : 'register'}`,
        {
          method: 'POST',
          body: JSON.stringify(
            mode === 'login'
              ? { email: email.trim(), password }
              : { email: email.trim(), password, name: name.trim() }
          )
        }
      );

      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);

      setToken(data.accessToken);
      setUser(data.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }


async function load() {
  if (!token) return;

  try {
    const [p, a, d, pr] = await Promise.all([
  api('/patients?limit=50', {}, token),
  api('/appointments?limit=50', {}, token),
  api('/departments', {}, token),
  api('/providers', {}, token)
]);

    setPatients(
      Array.isArray(p) ? p : Array.isArray(p?.data) ? p.data : []
    );

    setAppointments(
      Array.isArray(a) ? a : Array.isArray(a?.data) ? a.data : []
    );
    setDepartments(
  Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []
);

setProviders(
  Array.isArray(pr) ? pr : Array.isArray(pr?.data) ? pr.data : []
);
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Could not load records');
  }
}


  useEffect(() => {
    if (token) load();
  }, [token]);

  async function createPatient(e: React.FormEvent) {
  e.preventDefault();
  setBusy(true);
  setError('');

  try {
    if (!patientForm.dateOfBirth) {
      throw new Error('Date of birth is required');
    }

    const payload = {
      ...(user?.role !== 'PATIENT' && patientForm.mrn.trim()
        ? { mrn: patientForm.mrn.trim() }
        : {}),
      firstName: patientForm.firstName.trim(),
      lastName: patientForm.lastName.trim(),
      dateOfBirth: new Date(patientForm.dateOfBirth).toISOString(),
      ...(patientForm.phone.trim()
        ? { phone: patientForm.phone.trim() }
        : {}),
      ...(patientForm.email.trim()
        ? { email: patientForm.email.trim() }
        : {})
    };

    await api('/patients', {
      method: 'POST',
      body: JSON.stringify(payload)
    }, token);

    setPatientForm({
      mrn: '',
      firstName: '',
      lastName: '',
      dateOfBirth: '',
      phone: '',
      email: ''
    });

    await load();
    setError('Patient record saved successfully.');
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Could not save patient');
  } finally {
    setBusy(false);
  }
}
  async function book(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');

    try {
      const startsAt = new Date(appointmentForm.startsAt);
      const endsAt = new Date(appointmentForm.endsAt);

      if (
        Number.isNaN(startsAt.getTime()) ||
        Number.isNaN(endsAt.getTime()) ||
        endsAt <= startsAt
      ) {
        throw new Error('Please enter a valid appointment time range');
      }

      await api(
        '/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            ...appointmentForm,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString()
          })
        },
        token
      );

      await load();
      setError('Appointment booked successfully.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not book appointment');
    } finally {
      setBusy(false);
    }
  }


async function createDepartment(e: React.FormEvent) {
  e.preventDefault();
  setBusy(true);
  setError('');

  try {
    await api('/departments', {
      method: 'POST',
      body: JSON.stringify({
        name: departmentForm.name.trim(),
        description: departmentForm.description.trim()
      })
    }, token);

    setDepartmentForm({ name: '', description: '' });
    await load();
    setError('Department created successfully.');
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Could not create department');
  } finally {
    setBusy(false);
  }
}

async function createProvider(e: React.FormEvent) {
  e.preventDefault();
  setBusy(true);
  setError('');

  try {
    await api('/providers', {
      method: 'POST',
      body: JSON.stringify({
        departmentId: providerForm.departmentId,
        specialty: providerForm.specialty.trim()
      })
    }, token);

    setProviderForm({ departmentId: '', specialty: '' });
    await load();
    setError('Provider registered successfully.');
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Could not register provider');
  } finally {
    setBusy(false);
  }
}

async function createSchedule(e: React.FormEvent) {
  e.preventDefault();
  setBusy(true);
  setError('');

  try {
    const toMinutes = (time: string) => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };

    const startMinute = toMinutes(scheduleForm.startTime);
    const endMinute = toMinutes(scheduleForm.endTime);

    if (endMinute <= startMinute) {
      throw new Error('End time must be later than start time.');
    }

    await api(`/providers/${scheduleForm.providerId}/schedules`, {
      method: 'POST',
      body: JSON.stringify({
        weekday: Number(scheduleForm.weekday),
        startMinute,
        endMinute,
        timezone: scheduleForm.timezone
      })
    }, token);

    setError('Provider schedule created successfully.');
    await load();
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Could not create schedule');
  } finally {
    setBusy(false);
  }
}


  async function logout() {
    await api(
      '/auth/logout',
      {
        method: 'POST',
        body: JSON.stringify({
          refreshToken: localStorage.getItem('refreshToken')
        })
      },
      token
    ).catch(() => {});

    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');

    setUser(null);
    setToken('');
    setPatients([]);
    setAppointments([]);
    setError('');
  }

  if (!user) {
    return (
      <main className="min-h-screen grid place-items-center p-5">
        <section className="w-full max-w-md bg-white p-8 rounded-2xl shadow">
          <div className="text-sm font-bold text-teal-700">
            MEDICORE / HOSPITAL OPERATIONS
          </div>

          <h1 className="text-3xl font-bold mt-3">
            Care, coordinated.
          </h1>

          <p className="text-slate-500 mt-2">
            Secure access to appointments and patient care workflows.
          </p>

          <div className="flex gap-2 mt-6">
            <button
              onClick={() => setMode('login')}
              className={`px-4 py-2 rounded ${
                mode === 'login'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100'
              }`}
            >
              Sign in
            </button>

            <button
              onClick={() => setMode('register')}
              className={`px-4 py-2 rounded ${
                mode === 'register'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100'
              }`}
            >
              Create patient account
            </button>
          </div>

          <form onSubmit={submit} className="grid gap-3 mt-5">
            {mode === 'register' && (
              <input
                required
                minLength={2}
                className="border p-3 rounded"
                placeholder="Full name"
                value={name}
                onChange={e => setName(e.target.value)}
              />
            )}

            <input
              required
              type="email"
              className="border p-3 rounded"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />

            <input
              required
              minLength={12}
              type="password"
              className="border p-3 rounded"
              placeholder="Password (12+ characters)"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />

            <button
              disabled={busy}
              className="bg-teal-700 text-white p-3 rounded font-semibold disabled:opacity-50"
            >
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Register securely'}
            </button>
          </form>

          {error && (
            <p role="alert" className="mt-4 text-red-700 text-sm">
              {error}
            </p>
          )}

          <p className="text-xs text-slate-400 mt-5">
            Synthetic patient data only. Staff accounts are provisioned
            by an administrator.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <header className="bg-white border-b px-6 py-4 flex justify-between items-center">
        <div>
          <b className="text-xl">MediCore</b>
          <span className="ml-3 text-slate-400 text-sm">
            Hospital care management
          </span>
        </div>

        <div className="text-sm flex items-center gap-3">
          <span>{user.name} · {user.role}</span>

          <button
            className="border rounded px-3 py-2"
            onClick={logout}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-6">
        <h1 className="text-2xl font-bold">Workspace</h1>

        <p className="text-slate-500 mt-1">
          Role-based access · Server-enforced permissions
        </p>

        <nav className="flex flex-wrap gap-2 my-5">
          {[
  'overview',
  'patients',
  'appointments',
  ...(user.role === 'ADMIN' ? ['hospital'] : [])
].map(x => (
            <button
              key={x}
              onClick={() => setTab(x)}
              className={`px-4 py-2 rounded capitalize ${
                tab === x
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border'
              }`}
            >
              {x}
            </button>
          ))}
        </nav>

        {error && (
          <p className="bg-amber-50 text-amber-900 p-3 rounded mb-4">
            {error}
          </p>
        )}

        {tab === 'overview' && (
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl p-5">
              <p className="text-slate-500">Patients visible to your role</p>
              <b className="text-3xl">{patients.length}</b>
            </div>

            <div className="bg-white rounded-xl p-5">
              <p className="text-slate-500">Appointments visible to your role</p>
              <b className="text-3xl">{appointments.length}</b>
            </div>

            <div className="bg-white rounded-xl p-5">
              <p className="text-slate-500">Current access role</p>
              <b className="text-xl">{user.role}</b>
            </div>
          </div>
        )}

        {tab === 'patients' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <section className="bg-white p-5 rounded-xl">
              <h2 className="font-bold text-lg mb-4">
                Register patient
              </h2>

              <form onSubmit={createPatient} className="grid gap-3">
                {(
                  Object.keys(patientForm) as Array<keyof typeof patientForm>
                ).map(k => (
                  <input
                    key={k}
                    required={
                      ['firstName', 'lastName', 'dateOfBirth'].includes(k) ||
                      (k === 'mrn' && user.role !== 'PATIENT')
                    }
                    type={
                      k === 'dateOfBirth'
                        ? 'date'
                        : k === 'email'
                          ? 'email'
                          : 'text'
                    }
                    placeholder={
                      k === 'mrn' && user.role === 'PATIENT'
                        ? 'MRN (generated automatically)'
                        : k
                    }
                    className="border rounded p-2"
                    value={patientForm[k]}
                    onChange={e =>
                      setPatientForm({
                        ...patientForm,
                        [k]: e.target.value
                      })
                    }
                  />
                ))}

                <button
                  disabled={busy}
                  className="bg-teal-700 text-white p-3 rounded disabled:opacity-50"
                >
                  {busy ? 'Saving…' : 'Save patient record'}
                </button>
              </form>
            </section>

            <section className="bg-white p-5 rounded-xl">
              <h2 className="font-bold text-lg mb-3">
                Patient records
              </h2>


{patients.map(p => (
  <div key={p.id} className="border-b border-slate-200 py-4">
    <div className="flex justify-between items-start gap-3">
      <div>
        <b className="text-slate-900">
          {p.firstName} {p.lastName}
        </b>
        <p className="text-sm text-slate-500 mt-1">
          MRN: {p.mrn}
        </p>
        <p className="text-sm text-slate-500">
          DOB: {new Date(p.dateOfBirth).toLocaleDateString()}
        </p>
      </div>
      <span className="text-xs font-medium bg-teal-50 text-teal-700 px-2 py-1 rounded">
        Patient
      </span>
    </div>

    <div className="mt-3 bg-slate-50 border rounded-lg p-3">
      <p className="text-xs text-slate-500 mb-1">Patient Database ID</p>
      <div className="flex items-center justify-between gap-2">
        <code className="text-xs text-slate-700 break-all">{p.id}</code>
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(p.id)}
          className="shrink-0 text-xs font-semibold text-teal-700 hover:text-teal-900"
        >
          Copy ID
        </button>
      </div>
    </div>
  </div>
))}


              {!patients.length && (
                <p className="text-slate-400">
                  No records available to this account or role.
                </p>
              )}
            </section>
          </div>
        )}

        {tab === 'appointments' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <section className="bg-white p-5 rounded-xl">
              <h2 className="font-bold mb-4">Book appointment</h2>

              <form onSubmit={book} className="grid gap-3">

<select
  required
  className="w-full border border-slate-200 rounded-lg p-3 bg-white"
  value={appointmentForm.patientId}
  onChange={e =>
    setAppointmentForm({
      ...appointmentForm,
      patientId: e.target.value
    })
  }
>
  <option value="">Select patient</option>
  {patients.map(p => (
    <option key={p.id} value={p.id}>
      {p.firstName} {p.lastName} — {p.mrn}
    </option>
  ))}
</select>



<select
  required
  className="w-full border border-slate-200 rounded-lg p-3 bg-white"
  value={appointmentForm.providerId}
  onChange={e =>
    setAppointmentForm({
      ...appointmentForm,
      providerId: e.target.value
    })
  }
>
  <option value="">Select provider</option>
  {providers.map(p => (
    <option key={p.id} value={p.id}>
      {p.specialty} — {p.department?.name || 'General Department'}
    </option>
  ))}
</select>


                <label className="text-sm">
                  Starts
                  <input
                    required
                    type="datetime-local"
                    className="block border p-2 rounded w-full"
                    value={appointmentForm.startsAt}
                    onChange={e =>
                      setAppointmentForm({
                        ...appointmentForm,
                        startsAt: e.target.value
                      })
                    }
                  />
                </label>

                <label className="text-sm">
                  Ends
                  <input
                    required
                    type="datetime-local"
                    className="block border p-2 rounded w-full"
                    value={appointmentForm.endsAt}
                    onChange={e =>
                      setAppointmentForm({
                        ...appointmentForm,
                        endsAt: e.target.value
                      })
                    }
                  />
                </label>

                <input
                  required
                  className="border p-2 rounded"
                  value={appointmentForm.timezone}
                  onChange={e =>
                    setAppointmentForm({
                      ...appointmentForm,
                      timezone: e.target.value
                    })
                  }
                />

                <input
                  placeholder="Reason"
                  className="border p-2 rounded"
                  value={appointmentForm.reason}
                  onChange={e =>
                    setAppointmentForm({
                      ...appointmentForm,
                      reason: e.target.value
                    })
                  }
                />

                <button
                  disabled={busy}
                  className="bg-teal-700 text-white p-3 rounded disabled:opacity-50"
                >
                  {busy ? 'Booking…' : 'Book appointment'}
                </button>
              </form>
            </section>

            <section className="bg-white p-5 rounded-xl">
              <h2 className="font-bold mb-3">Appointments</h2>

              {appointments.map(a => (
                <div key={a.id} className="border-b py-3 text-sm">
                  {new Date(a.startsAt).toLocaleString()} · {a.status} ·
                  Provider {a.providerId}
                </div>
              ))}

              {!appointments.length && (
                <p className="text-slate-400">
                  No appointments available.
                </p>
              )}
            </section>
          </div>
        )}

        {tab === 'hospital' && user.role === 'ADMIN' && (
          <div className="space-y-6">

            {/* Department Management */}
            <section className="bg-white rounded-xl p-6">
              <h2 className="text-xl font-bold mb-4">
                Department Management
              </h2>

              <form onSubmit={createDepartment}
                className="grid md:grid-cols-3 gap-3">

                <input
                  required
                  minLength={2}
                  placeholder="Department name"
                  className="border rounded p-3"
                  value={departmentForm.name}
                  onChange={e => setDepartmentForm({
                    ...departmentForm,
                    name: e.target.value
                  })}
                />

                <input
                  placeholder="Description"
                  className="border rounded p-3"
                  value={departmentForm.description}
                  onChange={e => setDepartmentForm({
                    ...departmentForm,
                    description: e.target.value
                  })}
                />

                <button disabled={busy}
                  className="bg-slate-900 text-white rounded p-3 disabled:opacity-50">
                  Create Department
                </button>
              </form>

              <div className="mt-5 space-y-2">
                {departments.map(d => (
                  <div key={d.id}
                    className="border rounded-lg p-3">
                    <b>{d.name}</b>
                    <p className="text-sm text-slate-500">
                      {d.description || 'No description'}
                    </p>
                  </div>
                ))}

                {!departments.length && (
                  <p className="text-slate-400">
                    No departments registered yet.
                  </p>
                )}
              </div>
            </section>

            {/* Provider Registration */}
            <section className="bg-white rounded-xl p-6">
              <h2 className="text-xl font-bold mb-4">
                Register Healthcare Provider
              </h2>

              <form onSubmit={createProvider}
                className="grid md:grid-cols-3 gap-3">

                <select
                  required
                  className="border rounded p-3"
                  value={providerForm.departmentId}
                  onChange={e => setProviderForm({
                    ...providerForm,
                    departmentId: e.target.value
                  })}
                >
                  <option value="">Select department</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <input
                  required
                  minLength={2}
                  placeholder="Specialty (e.g. Cardiology)"
                  className="border rounded p-3"
                  value={providerForm.specialty}
                  onChange={e => setProviderForm({
                    ...providerForm,
                    specialty: e.target.value
                  })}
                />

                <button
                  disabled={busy || !departments.length}
                  className="bg-teal-700 text-white rounded p-3 disabled:opacity-50"
                >
                  Register Provider
                </button>
              </form>

              <h3 className="font-semibold mt-6 mb-3">
                Registered Providers ({providers.length})
              </h3>

              <div className="space-y-2">
                {providers.map(p => (
                  <div key={p.id}
                    className="border rounded-lg p-4">
                    <b>{p.user?.name || 'Provider profile'}</b>
                    <p className="text-sm text-slate-600">
                      {p.specialty} · {p.department?.name}
                    </p>
                    <p className="text-xs text-slate-400 break-all">
                      Provider ID: {p.id}
                    </p>
                  </div>
                ))}

                {!providers.length && (
                  <p className="text-slate-400">
                    No providers registered yet.
                  </p>
                )}
              </div>
            </section>

            {/* Provider Schedule */}
            <section className="bg-white rounded-xl p-6">
              <h2 className="text-xl font-bold mb-4">
                Provider Availability
              </h2>

              <form onSubmit={createSchedule}
                className="grid md:grid-cols-2 gap-3">

                <select
                  required
                  className="border rounded p-3"
                  value={scheduleForm.providerId}
                  onChange={e => setScheduleForm({
                    ...scheduleForm,
                    providerId: e.target.value
                  })}
                >
                  <option value="">Select provider</option>
                  {providers.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.specialty} — {p.department?.name}
                    </option>
                  ))}
                </select>

                <select
                  className="border rounded p-3"
                  value={scheduleForm.weekday}
                  onChange={e => setScheduleForm({
                    ...scheduleForm,
                    weekday: e.target.value
                  })}
                >
                  {[
                    'Sunday', 'Monday', 'Tuesday',
                    'Wednesday', 'Thursday', 'Friday', 'Saturday'
                  ].map((day, index) => (
                    <option key={day} value={index}>
                      {day}
                    </option>
                  ))}
                </select>

                <label className="text-sm">
                  Start time
                  <input
                    required
                    type="time"
                    className="block border rounded p-3 w-full"
                    value={scheduleForm.startTime}
                    onChange={e => setScheduleForm({
                      ...scheduleForm,
                      startTime: e.target.value
                    })}
                  />
                </label>

                <label className="text-sm">
                  End time
                  <input
                    required
                    type="time"
                    className="block border rounded p-3 w-full"
                    value={scheduleForm.endTime}
                    onChange={e => setScheduleForm({
                      ...scheduleForm,
                      endTime: e.target.value
                    })}
                  />
                </label>

                <input
                  required
                  className="border rounded p-3"
                  placeholder="Timezone"
                  value={scheduleForm.timezone}
                  onChange={e => setScheduleForm({
                    ...scheduleForm,
                    timezone: e.target.value
                  })}
                />

                <button
                  disabled={busy || !providers.length}
                  className="bg-teal-700 text-white rounded p-3 disabled:opacity-50"
                >
                  Save Provider Schedule
                </button>
              </form>

              <div className="mt-5 space-y-2">
                {providers.flatMap(p =>
                  (p.schedules || []).map((s: any) => (
                    <div key={s.id}
                      className="border rounded-lg p-3 text-sm">
                      <b>{p.specialty}</b>
                      <p>
                        {[
                          'Sunday', 'Monday', 'Tuesday',
                          'Wednesday', 'Thursday', 'Friday', 'Saturday'
                        ][s.weekday]}
                        {' · '}
                        {Math.floor(s.startMinute / 60)
                          .toString().padStart(2, '0')}:
                        {(s.startMinute % 60).toString().padStart(2, '0')}
                        {' – '}
                        {Math.floor(s.endMinute / 60)
                          .toString().padStart(2, '0')}:
                        {(s.endMinute % 60).toString().padStart(2, '0')}
                        {' · '}{s.timezone}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>

          </div>
        )}

      </div>
    </main>
  );
}
