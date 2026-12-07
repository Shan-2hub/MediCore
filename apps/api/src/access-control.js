export function roleCanReadPatient(role, relationships = {}) {
  if (role === 'ADMIN') return true;
  const relationshipByRole = {
    PATIENT: 'ownsRecord',
    DOCTOR: 'hasAssignedAppointment',
    NURSE: 'hasAssignedEncounter',
    RECEPTIONIST: 'hasAppointment',
    LAB_TECHNICIAN: 'hasLabOrder',
    BILLING_OFFICER: 'hasInvoice'
  };
  const relationship = relationshipByRole[role];
  return relationship ? relationships[relationship] === true : false;
}
