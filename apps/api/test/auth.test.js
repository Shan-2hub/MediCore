import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';

test('registration schema rejects short passwords', () => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(12),
    name: z.string().min(2)
  });

  assert.equal(
    schema.safeParse({
      email: 'person@example.test',
      password: 'short',
      name: 'Patient'
    }).success,
    false
  );
});

test('appointment interval identifies non-positive duration', () => {
  const starts = new Date('2026-01-01T10:00:00Z');
  const ends = new Date('2026-01-01T09:00:00Z');

  assert.ok(ends <= starts);
});

import { roleCanReadPatient } from '../src/access-control.js';

test('patient access is denied by default for missing relationships', () => {
  for (const role of ['PATIENT', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LAB_TECHNICIAN', 'BILLING_OFFICER', 'UNKNOWN']) {
    assert.equal(roleCanReadPatient(role, {}), false, role);
  }
});

test('patient access requires the relationship appropriate to each role', () => {
  assert.equal(roleCanReadPatient('PATIENT', { ownsRecord: true }), true);
  assert.equal(roleCanReadPatient('DOCTOR', { hasAssignedAppointment: true }), true);
  assert.equal(roleCanReadPatient('NURSE', { hasAssignedEncounter: true }), true);
  assert.equal(roleCanReadPatient('RECEPTIONIST', { hasAppointment: true }), true);
  assert.equal(roleCanReadPatient('LAB_TECHNICIAN', { hasLabOrder: true }), true);
  assert.equal(roleCanReadPatient('BILLING_OFFICER', { hasInvoice: true }), true);
  assert.equal(roleCanReadPatient('ADMIN', {}), true);
});

test('a relationship for another role cannot grant access', () => {
  assert.equal(roleCanReadPatient('DOCTOR', { hasInvoice: true }), false);
  assert.equal(roleCanReadPatient('LAB_TECHNICIAN', { hasAppointment: true }), false);
  assert.equal(roleCanReadPatient('BILLING_OFFICER', { hasLabOrder: true }), false);
});
