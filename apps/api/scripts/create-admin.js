import 'dotenv/config';
import readline from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import bcrypt from 'bcryptjs';
import {PrismaClient} from '@prisma/client';
const prisma=new PrismaClient();
const args=Object.fromEntries(process.argv.slice(2).map(x=>x.replace(/^--/,'').split('=')));
const rl=readline.createInterface({input:stdin,output:stdout});
try{
 const email=args.email||await rl.question('Admin email: ');
 const name=args.name||await rl.question('Admin name: ');
 const password=await rl.question('Choose a strong password (hidden input is not available in this terminal): ');
 if(password.length<12)throw new Error('Password must be at least 12 characters');
 const user=await prisma.user.create({data:{email:email.toLowerCase(),name,role:'ADMIN',passwordHash:await bcrypt.hash(password,12)}});
 console.log(`Administrator created: ${user.email}`);
} finally {rl.close();await prisma.$disconnect();}
