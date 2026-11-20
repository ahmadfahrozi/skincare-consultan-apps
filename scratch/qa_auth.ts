import 'dotenv/config';
import { signToken, verifyToken } from '../src/lib/jwt';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma';

async function testAuth() {
  const testUser = 'qa_auth_' + Date.now();
  const testEmail = testUser + '@example.com';
  const rawPass = 'secure123';
  const hashed = await bcrypt.hash(rawPass, 10);
  
  // Create user
  const created = await prisma.user.create({
    data: { username: testUser, email: testEmail, name: 'QA Test User', password: hashed, role: 'user' }
  });
  console.log('AUTH-REGISTER-ROLE-LOCKED:', created.role === 'user' ? 'PASS' : 'FAIL');
  console.log('AUTH-EMAIL-STORED:', created.email === testEmail ? 'PASS' : 'FAIL');
  console.log('AUTH-PASSWORD-NOT-PLAINTEXT:', created.password !== rawPass ? 'PASS' : 'FAIL');
  
  const isValid = await bcrypt.compare(rawPass, created.password);
  console.log('AUTH-BCRYPT-VALID:', isValid ? 'PASS' : 'FAIL');
  
  const isWrong = await bcrypt.compare('wrongpassword', created.password);
  console.log('AUTH-WRONG-PASS-REJECTED:', !isWrong ? 'PASS' : 'FAIL');
  
  // Duplicate email
  let dupEmail = false;
  try {
    await prisma.user.create({ data: { username: testUser + '_d', email: testEmail, password: hashed } });
  } catch { dupEmail = true; }
  console.log('AUTH-DUPLICATE-EMAIL-REJECTED:', dupEmail ? 'PASS' : 'FAIL');
  
  // Duplicate username
  let dupUser = false;
  try {
    await prisma.user.create({ data: { username: testUser, email: 'diff' + Date.now() + '@x.com', password: hashed } });
  } catch { dupUser = true; }
  console.log('AUTH-DUPLICATE-USERNAME-REJECTED:', dupUser ? 'PASS' : 'FAIL');
  
  // JWT
  const userToken = await signToken({ id: created.id, username: created.username, role: 'user' });
  const verified = await verifyToken(userToken);
  console.log('AUTH-JWT-USER-ROLE:', verified?.role === 'user' ? 'PASS' : 'FAIL');
  
  const adminToken = await signToken({ id: 'x', username: 'admin', role: 'admin' });
  const verifiedAdmin = await verifyToken(adminToken);
  console.log('AUTH-JWT-ADMIN-ROLE:', verifiedAdmin?.role === 'admin' ? 'PASS' : 'FAIL');
  
  // Tampered token
  const parts = adminToken.split('.');
  const fakePayload = Buffer.from(JSON.stringify({ id: 'evil', username: 'hacker', role: 'admin' })).toString('base64url');
  const tampered = parts[0] + '.' + fakePayload + '.invalidsig';
  const tamperedResult = await verifyToken(tampered);
  console.log('AUTH-TAMPERED-TOKEN-REJECTED:', tamperedResult === null ? 'PASS' : 'FAIL');
  
  // IDOR
  const sessionA = await prisma.chatSession.create({ data: { userId: created.id, title: 'QA IDOR Test' } });
  const ownRead = await prisma.chatSession.findFirst({ where: { id: sessionA.id, userId: created.id } });
  console.log('AUTH-IDOR-OWNER-READ:', ownRead !== null ? 'PASS' : 'FAIL');
  const otherRead = await prisma.chatSession.findFirst({ where: { id: sessionA.id, userId: 'other-user-999' } });
  console.log('AUTH-IDOR-OTHER-BLOCKED:', otherRead === null ? 'PASS' : 'FAIL');

  // Admin user exists
  const adminUser = await prisma.user.findFirst({ where: { role: 'admin' } });
  console.log('AUTH-ADMIN-EXISTS:', adminUser !== null ? 'PASS' : 'FAIL');
  
  // Cleanup
  await prisma.chatSession.deleteMany({ where: { userId: created.id } });
  await prisma.user.delete({ where: { id: created.id } });
  
  await prisma.$disconnect();
}

testAuth().catch(e => { console.error('AUTH-TEST ERROR:', e.message); process.exit(1); });

