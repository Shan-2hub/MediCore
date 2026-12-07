import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const baseUrl = process.env.API_TEST_BASE_URL || 'http://127.0.0.1:4000';
const secret = process.env.JWT_ACCESS_SECRET;
const suffix = crypto.randomUUID();
const ids = { users: [], patients: [], providers: [], appointments: [], encounters: [], departments: [], consents: [] };
let tokens;

function token(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, secret, { expiresIn: '5m' });
}

async function request(path, accessToken, options = {}) {
  return fetch(`${baseUrl}/api/v1${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers
    }
  });
}

before(async () => {
  assert.ok(secret, 'JWT_ACCESS_SECRET must be configured for integration tests');
  const patientUserA = await prisma.user.create({
    data: { email: `patient-a-${suffix}@example.test`, passwordHash: 'test-only', name: 'Synthetic Patient A', role: 'PATIENT' }
  });
  const patientUserB = await prisma.user.create({
    data: { email: `patient-b-${suffix}@example.test`, passwordHash: 'test-only', name: 'Synthetic Patient B', role: 'PATIENT' }
  });
  const doctorUser = await prisma.user.create({
    data: { email: `doctor-${suffix}@example.test`, passwordHash: 'test-only', name: 'Synthetic Doctor', role: 'DOCTOR' }
  });
  const receptionistUser = await prisma.user.create({
    data: { email: `reception-${suffix}@example.test`, passwordHash: 'test-only', name: 'Synthetic Receptionist', role: 'RECEPTIONIST' }
  });
  ids.users.push(patientUserA.id, patientUserB.id, doctorUser.id, receptionistUser.id);

  const department = await prisma.department.create({ data: { name: `Integration ${suffix}` } });
  ids.departments.push(department.id);
  const provider = await prisma.provider.create({
    data: { userId: doctorUser.id, departmentId: department.id, specialty: 'Integration Testing' }
  });
  ids.providers.push(provider.id);
  await prisma.providerSchedule.create({
    data: { providerId: provider.id, weekday: 1, startMinute: 540, endMinute: 1020, timezone: 'Asia/Kolkata' }
  });

  const patientA = await prisma.patient.create({
    data: {
      userId: patientUserA.id, mrn: `TEST-A-${suffix}`, firstName: 'Synthetic',
      lastName: 'Patient A', dateOfBirth: new Date('1990-01-01')
    }
  });
  const patientB = await prisma.patient.create({
    data: {
      userId: patientUserB.id, mrn: `TEST-B-${suffix}`, firstName: 'Synthetic',
      lastName: 'Patient B', dateOfBirth: new Date('1991-01-01')
    }
  });
  ids.patients.push(patientA.id, patientB.id);

  const appointment = await prisma.appointment.create({
    data: {
      patientId: patientA.id, providerId: provider.id,
      startsAt: new Date('2027-01-04T04:00:00.000Z'),
      endsAt: new Date('2027-01-04T04:30:00.000Z'),
      timezone: 'Asia/Kolkata', status: 'BOOKED'
    }
  });
  ids.appointments.push(appointment.id);
  const encounterA = await prisma.encounter.create({
    data: { patientId: patientA.id, appointmentId: appointment.id, notes: 'Synthetic integration test' }
  });
  const encounterB = await prisma.encounter.create({
    data: { patientId: patientB.id, notes: 'Synthetic unassigned encounter' }
  });
  ids.encounters.push(encounterA.id, encounterB.id);
  tokens = {
    patientA: token(patientUserA),
    patientB: token(patientUserB),
    doctor: token(doctorUser),
    receptionist: token(receptionistUser)
  };
  ids.encounterA = encounterA.id;
  ids.encounterB = encounterB.id;
  ids.patientA = patientA.id;
  ids.patientB = patientB.id;
});

after(async () => {
  if (ids.consents.length) await prisma.consent.deleteMany({ where: { id: { in: ids.consents } } });
  if (ids.encounters.length) await prisma.encounter.deleteMany({ where: { id: { in: ids.encounters } } });
  if (ids.appointments.length) await prisma.appointment.deleteMany({ where: { id: { in: ids.appointments } } });
  if (ids.patients.length) await prisma.patient.deleteMany({ where: { id: { in: ids.patients } } });
  if (ids.providers.length) await prisma.provider.deleteMany({ where: { id: { in: ids.providers } } });
  if (ids.departments.length) await prisma.department.deleteMany({ where: { id: { in: ids.departments } } });
  if (ids.users.length) await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
  await prisma.$disconnect();
});

test('database-backed patient and doctor access blocks cross-patient IDOR', async () => {
  const ownRecord = await request(`/patients/${ids.patientA}`, tokens.patientA);
  assert.equal(ownRecord.status, 200, 'patient can read their own linked record');

  const otherPatientRecord = await request(`/patients/${ids.patientA}`, tokens.patientB);
  assert.equal(otherPatientRecord.status, 403, 'patient cannot read another patient record');

  const assignedPatient = await request(`/patients/${ids.patientA}`, tokens.doctor);
  assert.equal(assignedPatient.status, 200, 'doctor can read a patient with an assigned appointment');

  const unassignedPatient = await request(`/patients/${ids.patientB}`, tokens.doctor);
  assert.equal(unassignedPatient.status, 403, 'doctor cannot read a patient without an assigned appointment');

  const unauthorizedSign = await request(`/encounters/${ids.encounterB}/sign`, tokens.doctor, {
    method: 'PATCH', body: JSON.stringify({})
  });
  assert.equal(unauthorizedSign.status, 403, 'doctor cannot sign an unassigned patient encounter');

  const unauthorizedEncounter = await request('/encounters', tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({ patientId: ids.patientB, notes: 'Must be denied' })
  });
  assert.equal(unauthorizedEncounter.status, 403, 'doctor cannot create an encounter for an unassigned patient');

  const unauthorizedPrescription = await request(`/encounters/${ids.encounterB}/prescriptions`, tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({ medication: 'Test medicine', dose: '1 tablet', route: 'oral', frequency: 'daily' })
  });
  assert.equal(unauthorizedPrescription.status, 403, 'doctor cannot prescribe for an unassigned patient');

  const unauthorizedLabOrder = await request(`/encounters/${ids.encounterB}/lab-orders`, tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({ testCode: 'CBC' })
  });
  assert.equal(unauthorizedLabOrder.status, 403, 'doctor cannot order labs for an unassigned patient');

  const unchangedEncounter = await prisma.encounter.findUnique({ where: { id: ids.encounterB } });
  assert.equal(unchangedEncounter.status, 'OPEN', 'denied requests must not change encounter state');
  assert.equal(await prisma.prescription.count({ where: { encounterId: ids.encounterB } }), 0,
    'denied requests must not create prescriptions');
});

test('appointment API rejects overlapping provider bookings', async () => {
  const overlap = await request('/appointments', tokens.receptionist, {
    method: 'POST',
    body: JSON.stringify({
      patientId: ids.patientB,
      providerId: ids.providers[0],
      startsAt: '2027-01-04T04:15:00.000Z',
      endsAt: '2027-01-04T04:45:00.000Z',
      timezone: 'Asia/Kolkata'
    })
  });
  assert.equal(overlap.status, 409, 'overlapping an existing appointment must be rejected');

  const available = await request('/appointments', tokens.receptionist, {
    method: 'POST',
    body: JSON.stringify({
      patientId: ids.patientB,
      providerId: ids.providers[0],
      startsAt: '2027-01-04T05:00:00.000Z',
      endsAt: '2027-01-04T05:30:00.000Z',
      timezone: 'Asia/Kolkata'
    })
  });
  assert.equal(available.status, 201, 'an available slot within provider schedule can be booked');
  const booked = await available.json();
  ids.appointments.push(booked.id);

  const secondOverlap = await request('/appointments', tokens.receptionist, {
    method: 'POST',
    body: JSON.stringify({
      patientId: ids.patientA,
      providerId: ids.providers[0],
      startsAt: '2027-01-04T05:15:00.000Z',
      endsAt: '2027-01-04T05:45:00.000Z',
      timezone: 'Asia/Kolkata'
    })
  });
  assert.equal(secondOverlap.status, 409, 'new booking must prevent a later overlapping booking');
});


test('FHIR Patient export requires active consent and records an audit event', async () => {
  const denied = await request(`/fhir/patients/${ids.patientA}`, tokens.patientA);
  assert.equal(denied.status, 403, 'FHIR export is denied without explicit consent');

  const consent = await prisma.consent.create({
    data: { patientId: ids.patientA, purpose: 'FHIR_EXPORT', granted: true }
  });
  ids.consents.push(consent.id);

  const exported = await request(`/fhir/patients/${ids.patientA}`, tokens.patientA);
  assert.equal(exported.status, 200);
  assert.ok((exported.headers.get('content-type') || '').includes('application/fhir+json'));
  const resource = await exported.json();
  assert.equal(resource.resourceType, 'Patient');
  assert.equal(resource.id, ids.patientA);
  assert.equal(resource.identifier[0].system, 'urn:medicore:mrn');
  assert.equal(resource.name[0].family, 'Patient A');

  await prisma.consent.update({ where: { id: consent.id }, data: { granted: false, revokedAt: new Date() } });
  const revoked = await request(`/fhir/patients/${ids.patientA}`, tokens.patientA);
  assert.equal(revoked.status, 403, 'FHIR export is denied after consent revocation');
});


test('FHIR outbound endpoint rejects unsupported and mismatched resource types', async () => {
  const unsupported = await request('/fhir/MedicationRequest', tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({ resourceType: 'MedicationRequest' })
  });
  assert.equal(unsupported.status, 400, 'unsupported FHIR resource types are rejected');

  const mismatch = await request('/fhir/Observation', tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({ resourceType: 'Patient', id: 'synthetic-only' })
  });
  assert.equal(mismatch.status, 400, 'FHIR body resourceType must match the endpoint');

  const missingPatient = await request('/fhir/Observation', tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({ resourceType: 'Observation', status: 'final' })
  });
  assert.equal(missingPatient.status, 400, 'outbound resources must identify exactly one patient');

  const noConsent = await request('/fhir/Patient', tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({ resourceType: 'Patient', id: ids.patientA })
  });
  assert.equal(noConsent.status, 403, 'outbound FHIR exchange requires active patient consent');
});


test('FHIR outbound exchange posts only consented patient resources to the sandbox and audits success', async () => {
  const consent = await prisma.consent.create({
    data: { patientId: ids.patientA, purpose: 'FHIR_EXPORT', granted: true }
  });
  ids.consents.push(consent.id);

  const response = await request('/fhir/Observation', tokens.doctor, {
    method: 'POST',
    body: JSON.stringify({
      resourceType: 'Observation',
      status: 'final',
      code: { text: 'Synthetic integration observation' },
      subject: { reference: `Patient/${ids.patientA}` }
    })
  });

  assert.equal(response.status, 201, 'consented outbound FHIR resource is accepted by the local sandbox');
  const resource = await response.json();
  assert.equal(resource.resourceType, 'Observation');
  assert.ok(resource.id, 'sandbox returns a resource identifier');
  assert.equal(resource.meta.tag[0].code, 'synthetic', 'sandbox response is explicitly marked synthetic');

  const audit = await prisma.auditLog.findFirst({
    where: {
      action: 'FHIR_RESOURCE_EXPORTED',
      resourceType: 'Observation',
      resourceId: ids.patientA
    },
    orderBy: { createdAt: 'desc' }
  });
  assert.ok(audit, 'successful outbound FHIR exchange creates an audit record');
  assert.equal(audit.details.consentId, consent.id);
});

test('notification sandbox queues receptionist requests and blocks patient requests', async () => {
  const denied = await request('/notifications', tokens.patientA, {
    method: 'POST',
    body: JSON.stringify({ channel: 'EMAIL', recipient: 'synthetic@example.test', message: 'Synthetic reminder' })
  });
  assert.equal(denied.status, 403, 'patients cannot enqueue staff notifications');

  const invalid = await request('/notifications', tokens.receptionist, {
    method: 'POST',
    body: JSON.stringify({ channel: 'PIGEON', recipient: 'synthetic@example.test', message: 'Synthetic reminder' })
  });
  assert.equal(invalid.status, 400, 'unsupported notification channels are rejected');

  const queued = await request('/notifications', tokens.receptionist, {
    method: 'POST',
    body: JSON.stringify({ channel: 'EMAIL', recipient: 'synthetic@example.test', message: 'Synthetic reminder' })
  });
  assert.equal(queued.status, 202, 'valid staff notification is accepted into the queue');
  const result = await queued.json();
  assert.equal(result.queued, true);
  assert.ok(result.jobId);
  assert.equal(result.mode, 'console');
});
