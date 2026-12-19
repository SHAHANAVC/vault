import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { app } from '../app';
import { User } from '../models/User';
import {
  AssistantInteractionClient,
  AssistantInteractionParams,
  AssistantService,
} from '../services/assistantService';

describe('Vault AI Guide Assistant (/assistant/chat)', () => {
  let replSet: MongoMemoryReplSet;
  const originalGeminiKey = process.env['GEMINI_API_KEY'];

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      instanceOpts: [
        {
          launchTimeout: 60000,
        },
      ],
    });
    const uri = replSet.getUri();
    await mongoose.connect(uri);
  }, 90000);

  afterAll(async () => {
    process.env['GEMINI_API_KEY'] = originalGeminiKey;
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  beforeEach(async () => {
    delete process.env['GEMINI_API_KEY'];
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      const col = collections[key];
      if (col) {
        await col.deleteMany({});
      }
    }
  });

  async function registerUser(
    name: string,
    email: string,
    password = 'Password123',
    inviteToken?: string
  ) {
    const res = await request(app).post('/auth/register').send({
      name,
      email,
      password,
      inviteToken,
    });
    const cookie = (res.headers['set-cookie'] as unknown as string[]) || [];
    const user = await User.findOne({ email: email.toLowerCase() });
    return { cookie, user: user!, body: res.body };
  }

  async function setupHousehold() {
    const owner = await registerUser('Arjun', 'arjun@example.com');
    const inviteRes = await request(app).post('/invites').set('Cookie', owner.cookie);
    const inviteToken = inviteRes.body.token as string;
    const partner = await registerUser('Priya', 'priya@example.com', 'Password123', inviteToken);
    return { owner, partner };
  }

  async function createBucket(
    cookie: string[],
    name: string,
    type: 'bank' | 'cash' | 'loan_given' | 'fixed_savings',
    openingBalance: number,
    visibility: 'shared' | 'balance_only' | 'private' = 'shared'
  ) {
    const res = await request(app).post('/buckets').set('Cookie', cookie).send({
      name,
      type,
      visibility,
      openingBalance,
    });
    return res.body.bucket as { id: string; name: string };
  }

  it('requires authentication and validates empty prompts', async () => {
    const unauth = await request(app).post('/assistant/chat').send({
      message: 'How do I add EMI?',
    });
    expect(unauth.status).toBe(401);

    const owner = await registerUser('Arjun', 'arjun@example.com');
    const invalid = await request(app)
      .post('/assistant/chat')
      .set('Cookie', owner.cookie)
      .send({ message: '   ' });
    expect(invalid.status).toBe(400);
  });

  it('works cleanly in offline fallback for Manglish EMI questions when GEMINI_API_KEY is unset', async () => {
    const { owner } = await setupHousehold();
    const pnb = await createBucket(owner.cookie, 'PNB', 'bank', 425000, 'shared');

    const res = await request(app)
      .post('/api/assistant/chat')
      .set('Cookie', owner.cookie)
      .send({
        message:
          'enik oru emi loan nd laptop nte 60000 nte athil njn 10000 adachu ini ella monthum enik pnb nn ee amount pokanam',
      });

    expect(res.status).toBe(200);
    expect(res.body.mode).toBe('offline_fallback');
    expect(res.body.notice).toMatch(/GEMINI_API_KEY/i);
    expect(Array.isArray(res.body.steps)).toBe(true);
    expect(res.body.steps.length).toBeGreaterThanOrEqual(3);
    expect(res.body.suggestedAction.type).toBe('open_plan_prefill');
    expect(res.body.suggestedAction.prefill).toMatchObject({
      kind: 'emi',
      name: 'Laptop EMI',
      totalRupees: '60000',
      alreadyPaidRupees: '10000',
      isOngoing: true,
      payFromBucketId: pnb.id,
    });
  });

  it('never leaks rupee balances, transaction notes, or partner private/balance_only accounts to Gemini', async () => {
    const { owner, partner } = await setupHousehold();
    const pnb = await createBucket(owner.cookie, 'PNB', 'bank', 425000, 'shared');
    await createBucket(owner.cookie, 'Owner Secret Cash', 'cash', 999900, 'private');
    await createBucket(partner.cookie, 'Partner Shared SBI', 'bank', 888800, 'shared');
    await createBucket(partner.cookie, 'Partner BalanceOnly', 'bank', 777700, 'balance_only');
    await createBucket(partner.cookie, 'Partner Private Cash', 'cash', 666600, 'private');

    let capturedParams: AssistantInteractionParams | null = null;
    const mockClient: AssistantInteractionClient = {
      interactions: {
        create: async (params) => {
          capturedParams = params;
          return {
            output_text: JSON.stringify({
              reply: 'Use EMIs & Plans -> + Add Plan -> Loan / EMI.',
              steps: ['Go to EMIs & Plans', 'Select PNB'],
              suggestedAction: {
                type: 'open_plan_prefill',
                label: 'Pre-fill Laptop EMI',
                planKind: 'emi',
                planName: 'Laptop EMI',
                totalRupees: '60000',
                alreadyPaidRupees: '10000',
                isOngoing: true,
                payFromBucketId: pnb.id,
              },
            }),
          };
        },
      },
    };

    const result = await AssistantService.askGuide(
      owner.user.householdId.toString(),
      owner.user._id.toString(),
      {
        message: 'How to add 60000 laptop EMI from PNB?',
        history: [],
      },
      mockClient
    );

    expect(result.mode).toBe('gemini');
    expect(result.suggestedAction).toMatchObject({
      type: 'open_plan_prefill',
      prefill: {
        payFromBucketId: pnb.id,
        totalRupees: '60000',
        alreadyPaidRupees: '10000',
      },
    });

    expect(capturedParams).not.toBeNull();
    const sentPrompt = capturedParams!.input;

    // Owner's own + partner's shared metadata should be visible
    expect(sentPrompt).toContain('PNB');
    expect(sentPrompt).toContain('Owner Secret Cash');
    expect(sentPrompt).toContain('Partner Shared SBI');

    // Partner's balance_only & private accounts must NEVER appear in Gemini payload
    expect(sentPrompt).not.toContain('Partner BalanceOnly');
    expect(sentPrompt).not.toContain('Partner Private Cash');

    // Rupee/paise balances must NEVER appear in Gemini payload
    expect(sentPrompt).not.toContain('425000');
    expect(sentPrompt).not.toContain('4250');
    expect(sentPrompt).not.toContain('999900');
    expect(sentPrompt).not.toContain('888800');
    expect(sentPrompt).not.toContain('777700');
    expect(sentPrompt).not.toContain('666600');
  });

  it('strips hallucinated bucket IDs from Gemini output and falls back gracefully on 429 quota errors', async () => {
    const { owner } = await setupHousehold();
    await createBucket(owner.cookie, 'PNB', 'bank', 100000, 'shared');

    // Hallucinated bucket ID sanitization
    const hallucinatingClient: AssistantInteractionClient = {
      interactions: {
        create: async () => ({
          output_text: JSON.stringify({
            reply: 'Add expense now.',
            steps: ['Tap - Expense'],
            suggestedAction: {
              type: 'open_transaction_prefill',
              label: 'Pre-fill Expense',
              txType: 'expense',
              amountRupees: '500',
              fromBucketId: 'non-existent-bucket-id',
            },
          }),
        }),
      },
    };

    const sanitized = await AssistantService.askGuide(
      owner.user.householdId.toString(),
      owner.user._id.toString(),
      { message: 'Spent 500 on groceries', history: [] },
      hallucinatingClient
    );

    expect(sanitized.mode).toBe('gemini');
    expect(sanitized.suggestedAction.type).toBe('open_transaction_prefill');
    if (sanitized.suggestedAction.type === 'open_transaction_prefill') {
      expect(sanitized.suggestedAction.prefill.fromBucketId).toBeUndefined();
      expect(sanitized.suggestedAction.prefill.amountRupees).toBe('500');
    }

    // 429 rate-limit failover to offline fallback
    const rateLimitedClient: AssistantInteractionClient = {
      interactions: {
        create: async () => {
          const err = Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
          throw err;
        },
      },
    };

    const recovered = await AssistantService.askGuide(
      owner.user.householdId.toString(),
      owner.user._id.toString(),
      { message: 'kadam koduthu 2000', history: [] },
      rateLimitedClient
    );

    expect(recovered.mode).toBe('offline_fallback');
    expect(recovered.notice).toMatch(/limit reached/i);
    expect(recovered.suggestedAction.type).toBe('navigate');
  });
});
