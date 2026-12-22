import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { app } from '../app';
import { User } from '../models/User';
import { PasswordResetToken } from '../models/PasswordResetToken';

describe('Password Reset (Brevo HTTPS Email) & In-App Change Password', () => {
  let replSet: MongoMemoryReplSet;
  const origBrevoKey = process.env['BREVO_API_KEY'];
  const origBrevoSender = process.env['BREVO_SENDER_EMAIL'];
  const origClientUrl = process.env['CLIENT_URL'];
  const origFetch = global.fetch;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      instanceOpts: [{ launchTimeout: 60000 }],
    });
    const uri = replSet.getUri();
    await mongoose.connect(uri);
  }, 90000);

  afterAll(async () => {
    process.env['BREVO_API_KEY'] = origBrevoKey;
    process.env['BREVO_SENDER_EMAIL'] = origBrevoSender;
    process.env['CLIENT_URL'] = origClientUrl;
    global.fetch = origFetch;
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  beforeEach(async () => {
    delete process.env['BREVO_API_KEY'];
    delete process.env['BREVO_SENDER_EMAIL'];
    process.env['CLIENT_URL'] = 'https://fam-cashflow-vault.vercel.app';
    global.fetch = origFetch;

    const collections = mongoose.connection.collections;
    for (const key in collections) {
      const col = collections[key];
      if (col) {
        await col.deleteMany({});
      }
    }
  });

  async function registerUser(name: string, email: string, password = 'OldPassword123') {
    const res = await request(app).post('/auth/register').send({ name, email, password });
    const cookie = (res.headers['set-cookie'] as unknown as string[]) || [];
    const user = await User.findOne({ email: email.toLowerCase() });
    return { cookie, user: user!, body: res.body };
  }

  it('returns 503 cleanly when Brevo email environment variables are not configured', async () => {
    await registerUser('Ashique', 'ashique@example.com');

    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'ashique@example.com' });

    expect(res.status).toBe(503);
    expect(res.body.message).toMatch(/not configured/i);
  });

  it('sends one-time reset email via Brevo HTTPS, prevents host poisoning, verifies, resets, and blocks token reuse', async () => {
    const { user } = await registerUser('Ashique', 'ashique@example.com', 'InitialPass123');

    process.env['BREVO_API_KEY'] = 'xkeysib-test-key';
    process.env['BREVO_SENDER_EMAIL'] = 'shahana@example.com';

    let capturedPayload: Record<string, unknown> | null = null;
    const mockFetch: typeof fetch = async (_input, init) => {
      capturedPayload = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(JSON.stringify({ messageId: '<test-msg-id>' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    global.fetch = mockFetch;

    // 1. Unknown email still returns 200 without creating any token or sending email
    const unknownRes = await request(app)
      .post('/auth/forgot-password')
      .send({ email: 'stranger@example.com' });
    expect(unknownRes.status).toBe(200);
    expect(capturedPayload).toBeNull();
    expect(await PasswordResetToken.countDocuments()).toBe(0);

    // 2. Registered email with spoofed Origin header uses allowlisted CLIENT_URL instead
    const forgotRes = await request(app)
      .post('/auth/forgot-password')
      .set('Origin', 'https://evil-phish.example')
      .send({ email: '  ASHIQUE@example.com ' });

    expect(forgotRes.status).toBe(200);
    expect(capturedPayload).not.toBeNull();

    const textBody = String(capturedPayload?.['textContent'] || '');
    expect(textBody).toContain('https://fam-cashflow-vault.vercel.app/reset-password?token=');
    expect(textBody).not.toContain('evil-phish.example');

    const tokenMatch = textBody.match(/token=([a-f0-9]{64})/);
    expect(tokenMatch?.[1]).toBeDefined();
    const rawToken = tokenMatch![1]!;

    // Raw token must NOT be stored plaintext in DB
    const storedToken = await PasswordResetToken.findOne({ userId: user._id });
    expect(storedToken).not.toBeNull();
    expect(storedToken!.tokenHash).not.toBe(rawToken);
    expect(storedToken!.tokenHash).toHaveLength(64);

    // 3. Verify token endpoint validates properly
    const verifyValid = await request(app)
      .get('/api/auth/reset-password/verify')
      .query({ token: rawToken });
    expect(verifyValid.status).toBe(200);
    expect(verifyValid.body.valid).toBe(true);

    const verifyInvalid = await request(app)
      .get('/api/auth/reset-password/verify')
      .query({ token: '0'.repeat(64) });
    expect(verifyInvalid.status).toBe(200);
    expect(verifyInvalid.body.valid).toBe(false);

    // 4. Complete password reset
    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, newPassword: 'BrandNewPassword99' });
    expect(resetRes.status).toBe(200);

    // Old password rejected, new password succeeds
    const oldLogin = await request(app)
      .post('/auth/login')
      .send({ email: 'ashique@example.com', password: 'InitialPass123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/auth/login')
      .send({ email: 'ashique@example.com', password: 'BrandNewPassword99' });
    expect(newLogin.status).toBe(200);

    // 5. Token reuse must fail
    const reuseRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, newPassword: 'AnotherPassword123' });
    expect(reuseRes.status).toBe(400);
  });

  it('rejects expired reset tokens', async () => {
    const { user } = await registerUser('Ashique', 'ashique@example.com');
    process.env['BREVO_API_KEY'] = 'xkeysib-test-key';
    process.env['BREVO_SENDER_EMAIL'] = 'shahana@example.com';

    let resetUrl = '';
    global.fetch = async (_input, init) => {
      const payload = JSON.parse(String(init?.body || '{}')) as { textContent?: string };
      resetUrl = payload.textContent || '';
      return new Response('{}', { status: 201 });
    };

    await request(app)
      .post('/auth/forgot-password')
      .send({ email: 'ashique@example.com' });

    const rawToken = resetUrl.match(/token=([a-f0-9]{64})/)![1]!;

    // Backdate token expiry
    await PasswordResetToken.updateOne(
      { userId: user._id },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    const verifyExpired = await request(app)
      .get('/auth/reset-password/verify')
      .query({ token: rawToken });
    expect(verifyExpired.body.valid).toBe(false);

    const expiredReset = await request(app)
      .post('/auth/reset-password')
      .send({ token: rawToken, newPassword: 'NewPassword777' });
    expect(expiredReset.status).toBe(400);
  });

  it('supports authenticated in-app password change and enforces currentPassword check', async () => {
    const { cookie } = await registerUser('Shahana', 'shahana@example.com', 'CurrentPass123');

    const unauth = await request(app)
      .post('/auth/change-password')
      .send({ currentPassword: 'CurrentPass123', newPassword: 'UpdatedPass123' });
    expect(unauth.status).toBe(401);

    const wrongCurrent = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({ currentPassword: 'WrongPassword', newPassword: 'UpdatedPass123' });
    expect(wrongCurrent.status).toBe(401);

    const success = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({ currentPassword: 'CurrentPass123', newPassword: 'UpdatedPass123' });
    expect(success.status).toBe(200);

    const loginNew = await request(app)
      .post('/auth/login')
      .send({ email: 'shahana@example.com', password: 'UpdatedPass123' });
    expect(loginNew.status).toBe(200);
  });
});
