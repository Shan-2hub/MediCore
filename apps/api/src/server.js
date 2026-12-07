import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { Queue } from 'bullmq';
import { roleCanReadPatient } from './access-control.js';
import { findMatchingProviderSchedule } from './appointment-rules.js';

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', { maxRetriesPerRequest: null });
const notificationQueue = new Queue('notifications', { connection: redis });
const app = express();
app.use(helmet());
app.use(cors({ origin: (process.env.WEB_ORIGIN || 'http://localhost:3000').split(',') }));
app.use(express.json({ limit: '1mb' }));
app.use((req,res,next)=>{ req.id = req.headers['x-request-id']?.toString() || crypto.randomUUID(); res.setHeader('X-Request-ID',req.id); next(); });

const fail=(res,status,message)=>res.status(status).json({error:{message},requestId:res.getHeader('X-Request-ID')});
const accessSecret=process.env.JWT_ACCESS_SECRET;
const refreshSecret=process.env.JWT_REFRESH_SECRET;
if (!accessSecret || !refreshSecret) throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required');
const roles=['PATIENT','RECEPTIONIST','DOCTOR','NURSE','LAB_TECHNICIAN','BILLING_OFFICER','ADMIN'];
const signAccess=(u)=>jwt.sign({sub:u.id,role:u.role,email:u.email},accessSecret,{expiresIn:process.env.ACCESS_TOKEN_TTL||'15m'});
const audit=async(req,action,type,id,details={})=>prisma.auditLog.create({data:{actorUserId:req.user?.sub,action,resourceType:type,resourceId:id,requestId:req.id,details}});
async function auth(req,res,next){
  try {
    const raw=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
    if(!raw)return fail(res,401,'Authentication required');
    const claims=jwt.verify(raw,accessSecret);
    const user=await prisma.user.findUnique({where:{id:claims.sub}});
    if(!user||!user.active)return fail(res,401,'Session is invalid');
    req.user={sub:user.id,role:user.role}; next();
  } catch { fail(res,401,'Invalid or expired access token'); }
}
const allow=(...allowed)=>(req,res,next)=>allowed.includes(req.user.role)?next():fail(res,403,'Insufficient role');
async function canReadPatient(req, patientId) {
  const role = req.user.role;
  if (role === 'ADMIN') return true;

  const relationships = {};
  if (role === 'PATIENT') {
    relationships.ownsRecord = Boolean(await prisma.patient.findFirst({
      where: { id: patientId, userId: req.user.sub },
      select: { id: true }
    }));
  } else if (role === 'DOCTOR') {
    relationships.hasAssignedAppointment = Boolean(await prisma.appointment.findFirst({
      where: { patientId, status: { not: 'CANCELLED' }, provider: { is: { userId: req.user.sub } } },
      select: { id: true }
    }));
  } else if (role === 'NURSE') {
    relationships.hasAssignedEncounter = Boolean(await prisma.encounter.findFirst({
      where: { patientId, appointment: { is: { provider: { is: { userId: req.user.sub } } } } },
      select: { id: true }
    }));
  } else if (role === 'RECEPTIONIST') {
    relationships.hasAppointment = Boolean(await prisma.appointment.findFirst({
      where: { patientId },
      select: { id: true }
    }));
  } else if (role === 'LAB_TECHNICIAN') {
    relationships.hasLabOrder = Boolean(await prisma.labOrder.findFirst({
      where: { encounter: { is: { patientId } } },
      select: { id: true }
    }));
  } else if (role === 'BILLING_OFFICER') {
    relationships.hasInvoice = Boolean(await prisma.invoice.findFirst({
      where: { patientId },
      select: { id: true }
    }));
  }

  return roleCanReadPatient(role, relationships);
}
async function patientGuard(req,res,next){
  const patientId=req.params.patientId||req.body.patientId;
  if(!patientId)return fail(res,400,'Patient ID is required');
  if(!(await canReadPatient(req,patientId)))return fail(res,403,'Patient record access denied');
  next();
}
async function canAccessEncounter(req, encounter) {
  if (!encounter) return false;
  return canReadPatient(req, encounter.patientId);
}

const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);

app.get('/api/v1/health',wrap(async(_req,res)=>{await prisma.$queryRaw`SELECT 1`; await redis.ping(); res.json({status:'ok',database:'ready',queue:'ready'});}));
app.post('/api/v1/auth/register',wrap(async(req,res)=>{
  const v=z.object({email:z.string().email().max(254),password:z.string().min(12).max(128),name:z.string().trim().min(2).max(100)}).safeParse(req.body);
  if(!v.success)return fail(res,400,'Valid name, email and password (12+ characters) are required');
  const email=v.data.email.toLowerCase();
  if(await prisma.user.findUnique({where:{email}}))return fail(res,409,'Email is already registered');
  const passwordHash=await bcrypt.hash(v.data.password,12);
  const user=await prisma.user.create({data:{email,passwordHash,name:v.data.name,role:'PATIENT'}});
  const accessToken=signAccess(user), refresh=crypto.randomBytes(48).toString('hex');
  await prisma.refreshToken.create({data:{tokenHash:crypto.createHash('sha256').update(refresh).digest('hex'),userId:user.id,expiresAt:new Date(Date.now()+7*86400000)}});
  res.status(201).json({user:{id:user.id,email:user.email,name:user.name,role:user.role},accessToken,refreshToken:refresh});
}));
app.post('/api/v1/auth/login',wrap(async(req,res)=>{
  const v=z.object({email:z.string().email(),password:z.string().min(1)}).safeParse(req.body);
  if(!v.success)return fail(res,400,'Valid email and password are required');
  const user=await prisma.user.findUnique({where:{email:v.data.email.toLowerCase()}});
  if(!user||!user.active||!(await bcrypt.compare(v.data.password,user.passwordHash)))return fail(res,401,'Email or password is incorrect');
  const refresh=crypto.randomBytes(48).toString('hex');
  await prisma.refreshToken.create({data:{tokenHash:crypto.createHash('sha256').update(refresh).digest('hex'),userId:user.id,expiresAt:new Date(Date.now()+7*86400000)}});
  res.json({user:{id:user.id,email:user.email,name:user.name,role:user.role},accessToken:signAccess(user),refreshToken:refresh});
}));
app.post('/api/v1/auth/refresh',wrap(async(req,res)=>{
  const token=z.string().min(40).safeParse(req.body.refreshToken); if(!token.success)return fail(res,400,'Refresh token required');
  const hash=crypto.createHash('sha256').update(token.data).digest('hex');
  const row=await prisma.refreshToken.findUnique({where:{tokenHash:hash},include:{user:true}});
  if(!row||row.revokedAt||row.expiresAt<new Date()||!row.user.active)return fail(res,401,'Refresh token is invalid');
  await prisma.refreshToken.update({where:{id:row.id},data:{revokedAt:new Date()}});
  const next=crypto.randomBytes(48).toString('hex');
  await prisma.refreshToken.create({data:{tokenHash:crypto.createHash('sha256').update(next).digest('hex'),userId:row.userId,expiresAt:new Date(Date.now()+7*86400000)}});
  res.json({accessToken:signAccess(row.user),refreshToken:next});
}));
app.post('/api/v1/auth/logout',auth,wrap(async(req,res)=>{
  if(req.body.refreshToken){const h=crypto.createHash('sha256').update(String(req.body.refreshToken)).digest('hex'); await prisma.refreshToken.updateMany({where:{tokenHash:h,userId:req.user.sub,revokedAt:null},data:{revokedAt:new Date()}});}
  res.status(204).end();
}));
app.get('/api/v1/me',auth,wrap(async(req,res)=>{const u=await prisma.user.findUnique({where:{id:req.user.sub},select:{id:true,email:true,name:true,role:true}});res.json(u);}));

// Patient registration and records


app.post('/api/v1/patients', auth, allow('PATIENT', 'RECEPTIONIST', 'ADMIN'), wrap(async (req, res) => {
  const schema = z.object({
    mrn: z.string().trim().optional().or(z.literal('')),
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    dateOfBirth: z.coerce.date(),
    phone: z.string().optional().or(z.literal('')),
    email: z.string().email().optional().or(z.literal(''))
  });

  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    return fail(res, 400, 'Invalid patient details: ' +
      parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')
    );
  }

  const isPatient = req.user.role === 'PATIENT';

  if (!isPatient && (!parsed.data.mrn || parsed.data.mrn.length < 3)) {
    return fail(res, 400, 'MRN must contain at least 3 characters');
  }

  if (isPatient) {
    const existing = await prisma.patient.findUnique({
      where: { userId: req.user.sub }
    });

    if (existing) {
      return fail(res, 409, 'Your patient profile already exists');
    }
  }

  const patientData = {
    mrn: isPatient
      ? `MRN-${crypto.randomBytes(8).toString('hex').toUpperCase()}`
      : parsed.data.mrn,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    dateOfBirth: parsed.data.dateOfBirth,
    phone: parsed.data.phone || null,
    email: parsed.data.email || null,
    ...(isPatient ? { userId: req.user.sub } : {})
  };

  try {
    const patient = await prisma.patient.create({
      data: patientData
    });

    await audit(req, 'PATIENT_REGISTERED', 'Patient', patient.id);

    return res.status(201).json(patient);
  } catch (error) {
    if (error.code === 'P2002') {
      return fail(res, 409, 'A patient record with these details already exists');
    }
    throw error;
  }
}));



app.get(
  '/api/v1/patients',
  auth,
  allow(
    'PATIENT',
    'RECEPTIONIST',
    'DOCTOR',
    'NURSE',
    'LAB_TECHNICIAN',
    'BILLING_OFFICER',
    'ADMIN'
  ),
  wrap(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    // Patients can only retrieve their own linked record.
    // Staff directory results are relationship-scoped and intentionally
    // exclude direct clinical/contact identifiers. Full records use patientGuard.
    let where = {};
    if (req.user.role === 'PATIENT') {
      where = { userId: req.user.sub };
    } else if (req.user.role === 'DOCTOR') {
      where = {
        appointments: {
          some: {
            status: { not: 'CANCELLED' },
            provider: { is: { userId: req.user.sub } }
          }
        }
      };
    } else if (req.user.role === 'NURSE') {
      where = {
        encounters: {
          some: {
            appointment: {
              is: { provider: { is: { userId: req.user.sub } } }
            }
          }
        }
      };
    } else if (req.user.role === 'LAB_TECHNICIAN') {
      where = { encounters: { some: { labOrders: { some: {} } } } };
    } else if (req.user.role === 'BILLING_OFFICER') {
      where = { invoices: { some: {} } };
    }

    const [data, total] = await prisma.$transaction([
      prisma.patient.findMany({
        where,
        select: { id: true, mrn: true, firstName: true, lastName: true, createdAt: true },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.patient.count({ where })
    ]);

    res.json({ data, page, limit, total });
  })
);

app.get('/api/v1/patients/:patientId',auth,patientGuard,wrap(async(req,res)=>{const p=await prisma.patient.findUnique({where:{id:req.params.patientId},include:{consents:true}});if(!p)return fail(res,404,'Patient not found');await audit(req,'PATIENT_RECORD_READ','Patient',p.id);res.json(p);}));
app.get('/api/v1/departments',auth,wrap(async(_req,res)=>res.json(await prisma.department.findMany({orderBy:{name:'asc'}}))));
app.post('/api/v1/departments',auth,allow('ADMIN'),wrap(async(req,res)=>{const v=z.object({name:z.string().trim().min(2),description:z.string().optional()}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid department');res.status(201).json(await prisma.department.create({data:v.data}));}));

app.get('/api/v1/providers', auth, wrap(async (req, res) => {
  const providers = await prisma.provider.findMany({
    include: {
      department: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      schedules: true
    },
    orderBy: {
      specialty: 'asc'
    }
  });

  res.json({ data: providers });
}));

app.post('/api/v1/providers',auth,allow('ADMIN'),wrap(async(req,res)=>{const v=z.object({userId:z.string().optional(),departmentId:z.string(),specialty:z.string().min(2)}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid provider');res.status(201).json(await prisma.provider.create({data:v.data}));}));
app.post('/api/v1/providers/:providerId/schedules',auth,allow('ADMIN'),wrap(async(req,res)=>{const v=z.object({weekday:z.number().int().min(0).max(6),startMinute:z.number().int().min(0).max(1439),endMinute:z.number().int().min(1).max(1440),timezone:z.string().min(3)}).safeParse(req.body);if(!v.success||v.data.endMinute<=v.data.startMinute)return fail(res,400,'Invalid schedule interval');res.status(201).json(await prisma.providerSchedule.create({data:{...v.data,providerId:req.params.providerId}}));}));

// Appointment collision prevention is enforced in a serializable transaction.
app.post('/api/v1/appointments',auth,allow('PATIENT','RECEPTIONIST','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({patientId:z.string(),providerId:z.string(),startsAt:z.coerce.date(),endsAt:z.coerce.date(),timezone:z.string().min(3),reason:z.string().max(500).optional()}).safeParse(req.body);
 if(!v.success||v.data.endsAt<=v.data.startsAt)return fail(res,400,'Invalid appointment interval');
 if(req.user.role==='PATIENT' && !(await canReadPatient(req,v.data.patientId)))return fail(res,403,'Cannot book for another patient');
 const provider = await prisma.provider.findUnique({ where: { id: v.data.providerId }, include: { schedules: true } });
 if (!provider) return fail(res,404,'Provider not found');
 const matchingSchedule = findMatchingProviderSchedule(v.data.startsAt,v.data.endsAt,provider.schedules);
 if (!matchingSchedule) return fail(res,409,'Appointment is outside the provider schedule or timezone availability');
 const created=await prisma.$transaction(async tx=>{
  const conflict=await tx.appointment.findFirst({where:{providerId:v.data.providerId,status:{in:['REQUESTED','BOOKED','CHECKED_IN']},startsAt:{lt:v.data.endsAt},endsAt:{gt:v.data.startsAt}}});
  if(conflict)throw Object.assign(new Error('Provider already has an appointment in this time range'),{status:409});
  return tx.appointment.create({data:{...v.data,timezone:matchingSchedule.timezone,status:'BOOKED'}});
 },{isolationLevel:'Serializable'});
 await audit(req,'APPOINTMENT_BOOKED','Appointment',created.id);res.status(201).json(created);
}));
app.get('/api/v1/appointments',auth,allow('PATIENT','RECEPTIONIST','DOCTOR','NURSE','ADMIN'),wrap(async(req,res)=>{
 const where={...(req.query.providerId?{providerId:String(req.query.providerId)}:{}),...(req.query.status?{status:String(req.query.status)}:{})};
 if(req.user.role==='PATIENT'){const p=await prisma.patient.findUnique({where:{userId:req.user.sub}});if(!p)return res.json({data:[],page:1,limit:20,total:0});where.patientId=p.id;}
 if(req.user.role==='DOCTOR'||req.user.role==='NURSE'){where.provider={is:{userId:req.user.sub}};}
 const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||20));
 const [data,total]=await prisma.$transaction([prisma.appointment.findMany({where,skip:(page-1)*limit,take:limit,orderBy:{startsAt:'asc'}}),prisma.appointment.count({where})]);res.json({data,page,limit,total});
}));
app.patch('/api/v1/appointments/:id/cancel',auth,wrap(async(req,res)=>{
 const a=await prisma.appointment.findUnique({where:{id:req.params.id}});
 if(!a)return fail(res,404,'Appointment not found');
 if(req.user.role==='PATIENT'&&!(await canReadPatient(req,a.patientId)))return fail(res,403,'Appointment access denied');
 if(!['PATIENT','RECEPTIONIST','ADMIN'].includes(req.user.role))return fail(res,403,'Cancellation not permitted');
 const updated=await prisma.appointment.update({where:{id:a.id},data:{status:'CANCELLED'}});await audit(req,'APPOINTMENT_CANCELLED','Appointment',a.id);res.json(updated);
}));
app.post('/api/v1/appointments/:id/waitlist',auth,allow('RECEPTIONIST','ADMIN'),wrap(async(req,res)=>{
 const a=await prisma.appointment.findUnique({where:{id:req.params.id}});if(!a)return fail(res,404,'Appointment not found');
 const job=await notificationQueue.add('waitlist-followup',{appointmentId:a.id},{jobId:`waitlist-${a.id}`,attempts:5,backoff:{type:'exponential',delay:1000},removeOnComplete:100,removeOnFail:false});res.status(202).json({queued:true,jobId:job.id});
}));

// Care encounter lifecycle, diagnosis, prescription, lab
app.post('/api/v1/encounters',auth,allow('DOCTOR','NURSE','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({patientId:z.string(),appointmentId:z.string().optional(),notes:z.string().max(5000).optional()}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid encounter');
 if(req.user.role!=='ADMIN' && !(await canReadPatient(req,v.data.patientId)))return fail(res,403,'Encounter access denied');
 if(v.data.appointmentId){const appointment=await prisma.appointment.findUnique({where:{id:v.data.appointmentId}});if(!appointment||appointment.patientId!==v.data.patientId)return fail(res,400,'Appointment does not belong to patient');}
 const e=await prisma.encounter.create({data:v.data});await audit(req,'ENCOUNTER_OPENED','Encounter',e.id);res.status(201).json(e);
}));
app.patch('/api/v1/encounters/:id/sign',auth,allow('DOCTOR','ADMIN'),wrap(async(req,res)=>{
 const e=await prisma.encounter.findUnique({where:{id:req.params.id}});if(!e)return fail(res,404,'Encounter not found');if(!(await canAccessEncounter(req,e)))return fail(res,403,'Encounter access denied');if(e.status!=='OPEN')return fail(res,409,'Encounter is not open');
 const u=await prisma.encounter.update({where:{id:e.id},data:{status:'SIGNED'}});await audit(req,'ENCOUNTER_SIGNED','Encounter',e.id);res.json(u);
}));
app.post('/api/v1/encounters/:id/diagnoses',auth,allow('DOCTOR','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({code:z.string().min(1),description:z.string().min(2)}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid diagnosis data');
 const e=await prisma.encounter.findUnique({where:{id:req.params.id}});if(!e)return fail(res,404,'Encounter not found');if(!(await canAccessEncounter(req,e)))return fail(res,403,'Encounter access denied');if(e.status!=='OPEN')return fail(res,409,'Encounter unavailable or closed');
 res.status(201).json(await prisma.diagnosis.create({data:{...v.data,encounterId:e.id}}));
}));
app.post('/api/v1/encounters/:id/prescriptions',auth,allow('DOCTOR','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({medication:z.string().min(2),dose:z.string().min(1),route:z.string().min(2),frequency:z.string().min(2)}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid prescription');
 const e=await prisma.encounter.findUnique({where:{id:req.params.id}});if(!e)return fail(res,404,'Encounter not found');if(!(await canAccessEncounter(req,e)))return fail(res,403,'Encounter access denied');if(e.status!=='OPEN')return fail(res,409,'Encounter unavailable or closed');
 res.status(201).json(await prisma.prescription.create({data:{...v.data,encounterId:e.id}}));
}));
app.post('/api/v1/encounters/:id/lab-orders',auth,allow('DOCTOR','NURSE','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({testCode:z.string().min(2)}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid lab order');
 const e=await prisma.encounter.findUnique({where:{id:req.params.id}});if(!e)return fail(res,404,'Encounter not found');if(!(await canAccessEncounter(req,e)))return fail(res,403,'Encounter access denied');if(e.status!=='OPEN')return fail(res,409,'Encounter unavailable or closed');
 res.status(201).json(await prisma.labOrder.create({data:{...v.data,encounterId:e.id}}));
}));
app.post('/api/v1/lab-orders/:id/results',auth,allow('LAB_TECHNICIAN','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({value:z.string().min(1),unit:z.string().min(1),referenceRange:z.string().optional()}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid lab result');
 const order=await prisma.labOrder.findUnique({where:{id:req.params.id}});if(!order)return fail(res,404,'Lab order not found');
 const result=await prisma.labResult.upsert({where:{labOrderId:order.id},create:{...v.data,labOrderId:order.id},update:v.data});
 await prisma.labOrder.update({where:{id:order.id},data:{status:'COMPLETED'}});await audit(req,'LAB_RESULT_RECORDED','LabOrder',order.id);res.status(201).json(result);
}));

// Billing, consent and auditable access
app.post('/api/v1/invoices',auth,allow('BILLING_OFFICER','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({patientId:z.string(),currency:z.string().length(3),items:z.array(z.object({description:z.string().min(2),quantity:z.number().int().positive(),unitPriceCents:z.number().int().nonnegative()})).min(1)}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid invoice');
 const totalCents=v.data.items.reduce((sum,i)=>sum+i.quantity*i.unitPriceCents,0);
 const inv=await prisma.invoice.create({data:{patientId:v.data.patientId,currency:v.data.currency.toUpperCase(),totalCents,items:{create:v.data.items}}});await audit(req,'INVOICE_ISSUED','Invoice',inv.id);res.status(201).json(inv);
}));
app.patch('/api/v1/invoices/:id/pay',auth,allow('BILLING_OFFICER','ADMIN'),wrap(async(req,res)=>{
 const i=await prisma.invoice.findUnique({where:{id:req.params.id}});if(!i)return fail(res,404,'Invoice not found');if(i.status!=='ISSUED')return fail(res,409,'Invoice is not payable');
 const u=await prisma.invoice.update({where:{id:i.id},data:{status:'PAID'}});await audit(req,'INVOICE_PAID','Invoice',i.id);res.json(u);
}));
app.post('/api/v1/patients/:patientId/consents',auth,allow('PATIENT','ADMIN'),patientGuard,wrap(async(req,res)=>{
 const v=z.object({purpose:z.string().min(3),granted:z.boolean()}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid consent');
 const c=await prisma.consent.create({data:{patientId:req.params.patientId,...v.data}});await audit(req,'CONSENT_RECORDED','Consent',c.id);res.status(201).json(c);
}));
app.patch('/api/v1/consents/:id/revoke',auth,allow('PATIENT','ADMIN'),wrap(async(req,res)=>{
 const c=await prisma.consent.findUnique({where:{id:req.params.id}});if(!c)return fail(res,404,'Consent not found');
 if(!(await canReadPatient(req,c.patientId)))return fail(res,403,'Consent access denied');
 const u=await prisma.consent.update({where:{id:c.id},data:{granted:false,revokedAt:new Date()}});await audit(req,'CONSENT_REVOKED','Consent',c.id);res.json(u);
}));
app.get('/api/v1/audit',auth,allow('ADMIN'),wrap(async(req,res)=>{
 const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Number(req.query.limit)||50);
 res.json(await prisma.auditLog.findMany({skip:(page-1)*limit,take:limit,orderBy:{createdAt:'desc'}}));
}));

// FHIR export: only an authorized clinician/patient may export a patient who has explicitly granted FHIR_EXPORT consent.
app.get('/api/v1/fhir/patients/:patientId',auth,allow('PATIENT','DOCTOR','ADMIN'),wrap(async(req,res)=>{
 const patientId=req.params.patientId;
 if(!(await canReadPatient(req,patientId)))return fail(res,403,'Patient record access denied');
 const consent=await prisma.consent.findFirst({where:{patientId,purpose:'FHIR_EXPORT',granted:true,revokedAt:null},orderBy:{recordedAt:'desc'}});
 if(!consent)return fail(res,403,'Active FHIR export consent is required');
 const patient=await prisma.patient.findUnique({where:{id:patientId}});
 if(!patient)return fail(res,404,'Patient not found');
 const telecom=[...(patient.phone?[{system:'phone',value:patient.phone}]:[]),...(patient.email?[{system:'email',value:patient.email}]:[])];
 const resource={resourceType:'Patient',id:patient.id,identifier:[{use:'usual',type:{text:'Medical record number'},system:'urn:medicore:mrn',value:patient.mrn}],name:[{use:'official',family:patient.lastName,given:[patient.firstName]}],birthDate:patient.dateOfBirth.toISOString().slice(0,10),...(telecom.length?{telecom}:{})};
 await audit(req,'FHIR_PATIENT_EXPORTED','Patient',patient.id,{consentId:consent.id,format:'FHIR R4'});
 res.type('application/fhir+json').json(resource);
}));

// FHIR exchange requires patient-level authorization, active export consent and an explicitly configured endpoint.
app.post('/api/v1/fhir/:resourceType',auth,allow('DOCTOR','ADMIN'),wrap(async(req,res)=>{
 const allowed=['Patient','Appointment','Encounter','Observation'];
 if(!allowed.includes(req.params.resourceType))return fail(res,400,'Unsupported FHIR resource type');
 if(!req.body||req.body.resourceType!==req.params.resourceType)return fail(res,400,'FHIR resourceType must match the URL');

 const patientReferences=[];
 if(req.params.resourceType==='Patient'&&typeof req.body.id==='string')patientReferences.push(req.body.id);
 for(const reference of [req.body.subject?.reference,req.body.patient?.reference,req.body.beneficiary?.reference]){
  if(typeof reference==='string'&&reference.startsWith('Patient/'))patientReferences.push(reference.slice('Patient/'.length));
 }
 if(req.params.resourceType==='Appointment'&&Array.isArray(req.body.participant)){
  for(const participant of req.body.participant){
   const reference=participant?.actor?.reference;
   if(typeof reference==='string'&&reference.startsWith('Patient/'))patientReferences.push(reference.slice('Patient/'.length));
  }
 }
 const uniquePatientIds=[...new Set(patientReferences.filter(Boolean))];
 if(uniquePatientIds.length!==1)return fail(res,400,'FHIR resource must identify exactly one patient');
 const patientId=uniquePatientIds[0];
 if(!(await canReadPatient(req,patientId)))return fail(res,403,'Patient record access denied');
 const patient=await prisma.patient.findUnique({where:{id:patientId},select:{id:true}});
 if(!patient)return fail(res,404,'Patient not found');
 const consent=await prisma.consent.findFirst({where:{patientId,purpose:'FHIR_EXPORT',granted:true,revokedAt:null},orderBy:{recordedAt:'desc'}});
 if(!consent)return fail(res,403,'Active FHIR export consent is required');
 if(!process.env.FHIR_BASE_URL)return fail(res,503,'FHIR endpoint is not configured');

 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetch(`${process.env.FHIR_BASE_URL.replace(/\/$/,'')}/${req.params.resourceType}`,{method:'POST',headers:{'Content-Type':'application/fhir+json',...(process.env.FHIR_TOKEN?{Authorization:`Bearer ${process.env.FHIR_TOKEN}`}:{})},body:JSON.stringify(req.body),signal:controller.signal});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)return fail(res,response.status,'FHIR server rejected resource');
  await audit(req,'FHIR_RESOURCE_EXPORTED',req.params.resourceType,patientId,{consentId:consent.id});
  res.status(201).json(body);
 } finally {clearTimeout(timer);}
}));
app.post('/api/v1/notifications',auth,allow('RECEPTIONIST','ADMIN'),wrap(async(req,res)=>{
 const v=z.object({channel:z.enum(['EMAIL','SMS']),recipient:z.string().min(3),message:z.string().min(1).max(1000)}).safeParse(req.body);if(!v.success)return fail(res,400,'Invalid notification');
 const job=await notificationQueue.add('sandbox-notification',v.data,{attempts:5,backoff:{type:'exponential',delay:2000},removeOnComplete:100,removeOnFail:false});
 res.status(202).json({queued:true,jobId:job.id,mode:process.env.NOTIFICATION_MODE||'console'});
}));

app.use((err,req,res,_next)=>{console.error(JSON.stringify({level:'error',requestId:req.id,message:err.message}));res.status(err.status||500).json({error:{message:err.status?err.message:'Internal server error'},requestId:req.id});});
const server=app.listen(Number(process.env.PORT||process.env.API_PORT||4000),'0.0.0.0',()=>console.log('MediCore API listening'));
async function shutdown(){server.close();await notificationQueue.close();await redis.quit();await prisma.$disconnect();process.exit(0);}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
export {app,prisma};
