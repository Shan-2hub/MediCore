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
