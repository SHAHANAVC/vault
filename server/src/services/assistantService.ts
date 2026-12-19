import { GoogleGenAI } from '@google/genai';
import {
  AssistantChatRequest,
  AssistantChatResponse,
  AssistantPlanPrefill,
  AssistantSuggestedAction,
  AssistantTransactionPrefill,
  BucketType,
  PlanKind,
  assistantChatResponseSchema,
  assistantRouteEnum,
} from '@vault/shared';
import { Bucket } from '../models/Bucket';

/**
 * Minimal, privacy-safe bucket metadata exposed to AI guidance.
 * Never includes rupee balances, descriptions, transaction history,
 * or partner `private` / `balance_only` buckets.
 */
export interface SafeAccountSummary {
  id: string;
  name: string;
  type: BucketType;
  isOwner: boolean;
}

/**
 * Minimal structural interface matching `@google/genai` `interactions.create`
 * so production and unit tests can pass real or mocked clients cleanly.
 */
export interface AssistantInteractionParams {
  model: string;
  system_instruction: string;
  input: string;
  store: boolean;
  response_format: {
    type: 'text';
    mime_type: 'application/json';
    schema: Record<string, unknown>;
  };
  generation_config: {
    max_output_tokens: number;
  };
}

export interface AssistantInteractionClient {
  interactions: {
    create(
      params: AssistantInteractionParams,
      options?: { timeout_ms?: number }
    ): Promise<{ output_text?: string }>;
  };
}

const GEMINI_PRIMARY_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_REQUEST_TIMEOUT_MS = 15_000;

interface RawGeminiAction {
  type?: 'none' | 'navigate' | 'open_plan_prefill' | 'open_transaction_prefill';
  label?: string;
  href?: string;
  planKind?: PlanKind;
  planName?: string;
  providerName?: string;
  category?: string;
  totalRupees?: string;
  monthlyRupees?: string;
  totalInstallments?: string;
  alreadyPaidRupees?: string;
  alreadyPaidMonths?: string;
  isOngoing?: boolean;
  payFromBucketId?: string;
  txType?: 'income' | 'expense' | 'transfer';
  amountRupees?: string;
  fromBucketId?: string;
  toBucketId?: string;
  purpose?: string;
}

interface RawGeminiOutput {
  reply?: string;
  steps?: string[];
  suggestedAction?: RawGeminiAction;
}

const GEMINI_RESPONSE_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Friendly concise answer in the same language as the user (English, Manglish, or Malayalam).',
    },
    steps: {
      type: 'array',
      items: { type: 'string' },
      description: 'Clear numbered step-by-step actions inside Vault.',
    },
    suggestedAction: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['none', 'navigate', 'open_plan_prefill', 'open_transaction_prefill'],
        },
        label: { type: 'string' },
        href: { type: 'string' },
        planKind: { type: 'string', enum: ['emi', 'savings_plan', 'kuri', 'gold_scheme'] },
        planName: { type: 'string' },
        providerName: { type: 'string' },
        category: { type: 'string' },
        totalRupees: { type: 'string' },
        monthlyRupees: { type: 'string' },
        totalInstallments: { type: 'string' },
        alreadyPaidRupees: { type: 'string' },
        alreadyPaidMonths: { type: 'string' },
        isOngoing: { type: 'boolean' },
        payFromBucketId: { type: 'string' },
        txType: { type: 'string', enum: ['income', 'expense', 'transfer'] },
        amountRupees: { type: 'string' },
        fromBucketId: { type: 'string' },
        toBucketId: { type: 'string' },
        purpose: { type: 'string' },
      },
      required: ['type'],
    },
  },
  required: ['reply', 'steps', 'suggestedAction'],
};

const VAULT_SYSTEM_PROMPT = `You are "Vault Guide", the friendly in-app AI assistant inside Vault — Family Cash Flow Manager.
Your ONLY job is to explain how to record and track finances in Vault using the app's exact screens, workflows, and the user's visible account names.

CRITICAL PRIVACY & SAFETY RULES:
1. NEVER ask for passwords, PINs, OTPs, bank credentials, or exact rupee balances.
2. NEVER invent account names or IDs that are not listed in the SAFE ACCOUNT CATALOG provided in the prompt.
3. You only guide the user and suggest a safe form pre-fill button — NEVER claim you saved or edited anything in their database.

VAULT SCREENS & EXACT LABELS:
- "Home" (/): Shows Available Cash & Bank (spendable money, excluding Fixed Savings & Kuri), Monthly Income / Expenses / Saved, Recent Activity (defaults to user's own entries), and quick "+ Income", "- Expense", and "Transfer" actions (top/bottom dock).
- "Accounts" (/buckets): Create accounts of type: "cash", "bank", "fixed_savings" (Locked Reserves), "kuri" (Chit Fund), "gold_scheme", "loan_given" (money lent to someone / receivable), "loan_taken" (personal loan owed). Privacy options: "shared", "balance_only", "private". Balances are NEVER edited directly — they change only through transactions.
- "EMIs & Plans" (/plans): Track recurring plans with "+ Add Plan":
  * "emi" -> Loan / EMI (laptop EMI, phone EMI, vehicle loan, personal loan, insurance EMI).
  * "savings_plan" -> Savings Plan (LIC, RD, GDS, daily deposit, target savings).
  * "kuri" -> Chit Fund / Kuri.
  * "gold_scheme" -> Gold Scheme.
  * ONGOING PLANS ALREADY STARTED BEFORE VAULT: Tick "Ongoing plan (already paid some before Vault)" and enter "Already Paid Amount (₹)" and/or "Months Already Paid" — Vault calculates remaining balance and end date automatically!
  * Select the user's bank/cash account under "Pay From Account" so each month clicking "Pay Installment" deducts from that bank account automatically.
- "History" (/transactions): Filter by month, type (All / Income / Expense / Transfer), account, category, creator (Mine / Partner's / All), or void an erroneous transaction you created.
- "Guide" (/guide): Complete step-by-step user manual.

FINANCE RULES TO UPHOLD:
- Lending money to a friend/person ("kadam koduthu"): Create a "loan_given" account in Accounts (e.g. "Lent - Friend"), then record a "Transfer" (From: Bank/Cash -> To: Loan Given account). That moves money without inflating Monthly Expenses! Repayment is a Transfer back.
- Moving money between your own bank & cash: ALWAYS record as "Transfer" (never Expense + Income).
- Spending on groceries, bills, shopping: "- Expense". Salary or business inflow: "+ Income".

LANGUAGE & OUTPUT STYLE:
- Detect the user's language naturally:
  * If written in Manglish (Malayalam written in English letters like "enik", "njn", "adachu", "kadam", "ngane", "patto"), reply in friendly, simple Manglish + clear English Vault button names (e.g., "EMIs & Plans", "Loan / EMI", "Pay Installment").
  * If written in Malayalam script, reply in clear conversational Malayalam + exact English Vault UI labels.
  * Otherwise reply in concise, warm English.
- Keep "steps" practical (2 to 5 concise steps).
- Whenever the user describes a concrete EMI, loan, kuri, gold scheme, or LIC/RD savings plan, return suggestedAction.type = "open_plan_prefill" with extracted rupee numbers (as plain digit strings like "60000"), isOngoing=true when partial payments were already made, and matching payFromBucketId from the Safe Account Catalog if they named a bank/cash account!
- Whenever the user describes a concrete income, expense, or transfer, return suggestedAction.type = "open_transaction_prefill" with matching bucket IDs from the Safe Account Catalog.
- Otherwise use "navigate" (one of /plans, /buckets, /transactions, /dashboard, /guide) or "none".`;

function isManglishOrMalayalam(text: string): boolean {
  if (/[\u0D00-\u0D7F]/.test(text)) {
    return true;
  }
  const manglishWords =
    /\b(enik|enikk|njn|njan|athil|ini|ella|monthum|masam|maasam|adachu|adach|koduthu|kodthu|kadam|ngane|engane|patto|pattumo|evde|evide|enth|entha|cheyya|cheyyan|cheyy|akum|aakum|vend|venam|aano|mathi|poyath|kittan|pokanam|chelavu|shambalam|kuri)\b/i;
  return manglishWords.test(text);
}

function parseNumericToken(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim().toLowerCase();
  const hasK = cleaned.endsWith('k');
  const numPart = hasK ? cleaned.slice(0, -1) : cleaned;
  const value = Number(numPart);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.round(hasK ? value * 1000 : value);
}

function extractRupeeAmounts(text: string): number[] {
  const results: number[] = [];
  const regex = /(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?\s*[kK]?)\b/g;
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    const rawGroup = match[1];
    if (rawGroup) {
      // Skip numbers immediately followed by month indicators so "12 months" isn't treated as ₹12
      const afterIndex = match.index + match[0].length;
      const tail = text.slice(afterIndex, afterIndex + 16);
      if (!/^\s*(?:month|months|masam|maasam|yr|year|years|days|thavana)/i.test(tail)) {
        const parsed = parseNumericToken(rawGroup);
        if (parsed !== null && parsed >= 10) {
          results.push(parsed);
        }
      }
    }
    match = regex.exec(text);
  }
  return results;
}

function extractMonthCount(text: string): number | null {
  const match = text.match(/(\d{1,3})\s*(?:months?|masam|maasam|installments?|emis?)\b/i);
  if (!match || !match[1]) {
    return null;
  }
  const n = Number(match[1]);
  return Number.isInteger(n) && n > 0 && n <= 360 ? n : null;
}

function findMatchingAccount(
  text: string,
  accounts: SafeAccountSummary[],
  preferredTypes?: BucketType[]
): SafeAccountSummary | undefined {
  const lower = text.toLowerCase();
  const candidates = preferredTypes
    ? accounts.filter((a) => preferredTypes.includes(a.type))
    : accounts;

  // Prefer owner accounts when choosing payment source
  const sorted = [...candidates].sort((a, b) => Number(b.isOwner) - Number(a.isOwner));

  // Direct substring or acronym match (e.g., "pnb" matches "PNB", "sbi" matches "SBI Thiruvannur")
  for (const acc of sorted) {
    const accLower = acc.name.toLowerCase();
    if (lower.includes(accLower)) {
      return acc;
    }
    const words = accLower.split(/\s+/).filter((w) => w.length >= 2);
    if (words.some((w) => new RegExp(`\\b${escapeRegex(w)}\\b`, 'i').test(lower))) {
      return acc;
    }
  }

  return undefined;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function inferPlanTitle(text: string, defaultTitle: string): string {
  const itemMatches = text.match(
    /\b(laptop|phone|mobile|iphone|bike|scooter|car|vehicle|gold|tv|fridge|washing machine|lic|rd|gds|insurance|home|personal|education|kuri|chit)\b/i
  );
  if (!itemMatches || !itemMatches[1]) {
    return defaultTitle;
  }
  const word = itemMatches[1];
  const capitalized = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  if (/^(lic|rd|gds)$/i.test(word)) {
    return `${word.toUpperCase()} Savings Plan`;
  }
  if (/kuri|chit/i.test(word)) {
    return 'Monthly Kuri';
  }
  return defaultTitle.includes('Loan') || defaultTitle.includes('EMI')
    ? `${capitalized} EMI`
    : `${capitalized} Plan`;
}

function sanitizeRupeesString(val?: string): string | undefined {
  if (!val) return undefined;
  const cleaned = val.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return String(Math.round(num));
}

function sanitizeIntString(val?: string): string | undefined {
  if (!val) return undefined;
  const cleaned = val.replace(/\D/g, '').trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  if (!Number.isInteger(num) || num < 0) return undefined;
  return String(num);
}

export class AssistantService {
  /**
   * Fetches strictly privacy-safe account metadata for Gemini context.
   * Excludes balances, descriptions, transactions, and partner's `private` / `balance_only` buckets.
   */
  static async getSafeAccountCatalog(
    householdId: string,
    viewerId: string
  ): Promise<SafeAccountSummary[]> {
    const docs = await Bucket.find({
      householdId,
      isArchived: false,
      $or: [{ ownerId: viewerId }, { visibility: 'shared' }],
    })
      .select('_id name type ownerId')
      .sort({ createdAt: 1 })
      .lean();

    return docs.map((doc) => ({
      id: doc._id.toString(),
      name: doc.name,
      type: doc.type,
      isOwner: doc.ownerId.toString() === viewerId,
    }));
  }

  /**
   * Pure deterministic fallback guide when `GEMINI_API_KEY` is missing,
   * unavailable, or hits free-tier rate limits. Understands Manglish & English.
   */
  static buildOfflineFallback(
    message: string,
    safeAccounts: SafeAccountSummary[],
    notice?: string
  ): AssistantChatResponse {
    const lower = message.toLowerCase();
    const manglish = isManglishOrMalayalam(message);
    const numbers = extractRupeeAmounts(message);
    const months = extractMonthCount(message);
    const liquidAccount = findMatchingAccount(message, safeAccounts, ['bank', 'cash']);
    const loanGivenAccount = safeAccounts.find((a) => a.type === 'loan_given' && a.isOwner) ??
      safeAccounts.find((a) => a.type === 'loan_given');

    const hasPaidWord = /\b(adachu|adach|already|paid|koduthu|kodthu|done|baki|remaining)\b/i.test(lower);
    const isPlanEmi = /\b(emi|installment|hdb|idfc|bima|vehicle loan|laptop|mobile|phone|loan)\b/i.test(lower) &&
      !/\b(kadam|lent|friend|oral|oralk)\b/i.test(lower);
    const isKuri = /\b(kuri|chit|chitty)\b/i.test(lower);
    const isGold = /\b(gold|swarnam)\b/i.test(lower);
    const isSavingsPlan = /\b(lic|rd|gds|daily deposit|insurance|savings plan|recurring deposit)\b/i.test(lower);
    const isLending = /\b(kadam|lent|loaned|lending|borrow(?:ed)? to|friend)\b/i.test(lower);
    const isIncome = /\b(salary|shambalam|income|received|kitti|bonus|freelance)\b/i.test(lower);
    const isTransfer = /\b(transfer|maatti|moved|atm|withdraw)\b/i.test(lower);
    const isExpense = /\b(expense|chelavu|spent|bought|grocery|groceries|bill|rent|shopping)\b/i.test(lower);

    // 1. EMI / Loan / Savings Plan / Kuri / Gold Scheme
    if (isPlanEmi || isKuri || isGold || isSavingsPlan) {
      let kind: PlanKind = 'emi';
      let defaultName = 'Loan EMI';
      let category = 'EMI / Loan';
      if (isKuri) {
        kind = 'kuri';
        defaultName = 'Monthly Kuri';
        category = 'Chit Fund';
      } else if (isGold) {
        kind = 'gold_scheme';
        defaultName = 'Gold Scheme';
        category = 'Gold Savings';
      } else if (isSavingsPlan) {
        kind = 'savings_plan';
        defaultName = 'Savings Plan';
        category = 'Savings';
      }

      const planName = inferPlanTitle(message, defaultName);
      const totalRupees = numbers[0] ? String(numbers[0]) : undefined;
      const alreadyPaidRupees =
        hasPaidWord && numbers[1] && (!numbers[0] || numbers[1] < numbers[0])
          ? String(numbers[1])
          : undefined;
      const monthlyRupees =
        !alreadyPaidRupees && numbers[1]
          ? String(numbers[1])
          : numbers[2]
            ? String(numbers[2])
            : undefined;
      const isOngoing = Boolean(alreadyPaidRupees || hasPaidWord);

      const payFromHint = liquidAccount
        ? manglish
          ? `"${liquidAccount.name}" account "Pay From Account" aayi select cheyyu.`
          : `Select "${liquidAccount.name}" under "Pay From Account".`
        : manglish
          ? 'Bank / Cash account "Pay From Account" aayi select cheyyu.'
          : 'Select your Bank or Cash account under "Pay From Account".';

      const totalHint = totalRupees ? `₹${Number(totalRupees).toLocaleString('en-IN')}` : 'total amount';
      const paidHint = alreadyPaidRupees
        ? `₹${Number(alreadyPaidRupees).toLocaleString('en-IN')}`
        : null;

      const reply = manglish
        ? `${planName} track cheyyan "EMIs & Plans" page-il poyi "+ Add Plan" use cheyyam.${isOngoing && paidHint ? ` Already ${paidHint} adachathu kondu "Ongoing plan" tick cheythal baki balance & months Vault thanne calculate cheyyum.` : ''} Oru normal Expense aayi add cheyyenda.`
        : `Track your ${planName} in "EMIs & Plans" using "+ Add Plan".${isOngoing && paidHint ? ` Because you already paid ${paidHint}, enable "Ongoing plan" so Vault tracks only the remaining amount and months.` : ''} Each month, tap "Pay Installment" to auto-debit your bank account.`;

      const steps = manglish
        ? [
            'Top menu-il "EMIs & Plans" thurannu "+ Add Plan" click cheyyu.',
            `Plan type "${kind === 'emi' ? 'Loan / EMI' : kind === 'kuri' ? 'Chit Fund / Kuri' : kind === 'gold_scheme' ? 'Gold Scheme' : 'Savings Plan'}" select cheyth ${totalHint} kodukku.`,
            isOngoing
              ? `"Ongoing plan (already paid some before Vault)" tick cheythu${paidHint ? ` ${paidHint}` : ''} "Already Paid Amount" box-il kodukku.`
              : 'Monthly installment amount-um due day-um enter cheyyu.',
            payFromHint,
            'Ini ella month-um ee plan-il "Pay Installment" amarthiyal mathi — bank balance-um remaining EMI-um auto update aakum.',
          ]
        : [
            'Open "EMIs & Plans" and click "+ Add Plan".',
            `Choose "${kind === 'emi' ? 'Loan / EMI' : kind === 'kuri' ? 'Chit Fund / Kuri' : kind === 'gold_scheme' ? 'Gold Scheme' : 'Savings Plan'}" and enter ${totalHint}.`,
            isOngoing
              ? `Check "Ongoing plan (already paid some before Vault)" and enter${paidHint ? ` ${paidHint}` : ' your prior paid amount'} in "Already Paid Amount".`
              : 'Enter the monthly installment amount and due day.',
            payFromHint,
            'Every month, click "Pay Installment" on that plan to deduct from your bank and update remaining installments.',
          ];

      const prefill: AssistantPlanPrefill = {
        kind,
        name: planName,
        category,
        totalRupees,
        monthlyRupees,
        totalInstallments: months ? String(months) : undefined,
        alreadyPaidRupees,
        isOngoing,
        payFromBucketId: liquidAccount?.id,
      };

      return {
        reply,
        steps,
        suggestedAction: {
          type: 'open_plan_prefill',
          label: manglish ? `Pre-fill ${planName} Form →` : `Open Pre-filled ${planName} Form →`,
          prefill,
        },
        mode: 'offline_fallback',
        ...(notice ? { notice } : {}),
      };
    }

    // 2. Lending money (`kadam koduthu`)
    if (isLending) {
      const amountRupees = numbers[0] ? String(numbers[0]) : undefined;
      if (liquidAccount && loanGivenAccount) {
        return {
          reply: manglish
            ? 'Oralk kadam koduthathu Expense aakathirikkan Bank-il ninnum "Loan Given" account-ilek Transfer aayi add cheyyu.'
            : 'Record money lent as a Transfer from your Bank/Cash to a "Loan Given" account so it does not inflate Monthly Expenses.',
          steps: manglish
            ? [
                '"+ Transfer" click cheyyu.',
                `From Account: "${liquidAccount.name}" -> To Account: "${loanGivenAccount.name}" select cheyyu.`,
                'Person-nte perum amount-um Note-il ezhuthi save cheyyu. Tirichu kittumbo reverse Transfer cheyyam.',
              ]
            : [
                'Open "Transfer".',
                `Select From: "${liquidAccount.name}" -> To: "${loanGivenAccount.name}".`,
                'Add the person’s name in the note and save. When repaid, transfer back.',
              ],
          suggestedAction: {
            type: 'open_transaction_prefill',
            label: manglish ? 'Pre-fill Lent Transfer →' : 'Open Pre-filled Lent Transfer →',
            prefill: {
              txType: 'transfer',
              amountRupees,
              fromBucketId: liquidAccount.id,
              toBucketId: loanGivenAccount.id,
              purpose: 'Loan given',
            },
          },
          mode: 'offline_fallback',
          ...(notice ? { notice } : {}),
        };
      }

      return {
        reply: manglish
          ? 'Oralk kadam koduthathu track cheyyan aadyam oru "Loan Given (Receivable)" account create cheyyuka, pinne Bank-il ninnum athilek Transfer cheyyuka.'
          : 'To track money lent without distorting expenses, first create a "Loan Given" account in Accounts, then transfer the amount into it.',
        steps: manglish
          ? [
              '"Accounts" page-il poyi "+ Add Bucket" click cheyyu.',
              'Type "Loan Given" koduthu per ezhuthu (e.g., "Lent - Friend") with opening balance 0.',
              'Pinne "Transfer" click cheythu Bank-il ninnum aa Loan Given account-ilek amount transfer cheyyu.',
              'Avan cash tirichu tharumbo reverse Transfer (Loan Given -> Bank) cheythal mathi.',
            ]
          : [
              'Go to "Accounts" and click "+ Add Bucket".',
              'Choose type "Loan Given", name it (e.g., "Lent - Friend"), and save with ₹0.',
              'Click "Transfer" and move the lent amount from your Bank/Cash to that Loan Given account.',
              'When they pay you back, transfer from the Loan Given account back into your Bank/Cash.',
            ],
        suggestedAction: {
          type: 'navigate',
          label: manglish ? 'Go to Accounts →' : 'Open Accounts →',
          href: '/buckets',
        },
        mode: 'offline_fallback',
        ...(notice ? { notice } : {}),
      };
    }

    // 3. Income / Expense / Transfer quick prefill
    if (isIncome || isTransfer || isExpense) {
      const txType: 'income' | 'expense' | 'transfer' = isIncome
        ? 'income'
        : isTransfer
          ? 'transfer'
          : 'expense';
      const amountRupees = numbers[0] ? String(numbers[0]) : undefined;
      const defaultFrom = txType === 'income' ? undefined : liquidAccount?.id;
      const defaultTo = txType === 'income' ? liquidAccount?.id : undefined;
      const prefill: AssistantTransactionPrefill = {
        txType,
        amountRupees,
        fromBucketId: defaultFrom,
        toBucketId: defaultTo,
        category: txType === 'income' ? 'Salary' : txType === 'expense' ? 'General' : undefined,
      };

      const title =
        txType === 'income'
          ? manglish
            ? '+ Income'
            : 'Income'
          : txType === 'transfer'
            ? 'Transfer'
            : manglish
              ? '- Expense'
              : 'Expense';

      return {
        reply: manglish
          ? `Ee entry record cheyyan "${title}" button use cheyyam. Account select cheythal balance auto update aakum.`
          : `Use "${title}" to log this cleanly so your account balance stays accurate automatically.`,
        steps: manglish
          ? [
              `Bottom-right quick dock-il "${title}" click cheyyu.`,
              liquidAccount
                ? `Account "${liquidAccount.name}" select cheythu amount kodukku.`
                : 'Correct Bank or Cash account select cheythu amount kodukku.',
              'Save amarthiyal ledger-il add aakum; thettiyenk History-il void cheyyam.',
            ]
          : [
              `Click "${title}" in the quick action dock.`,
              liquidAccount
                ? `Select "${liquidAccount.name}" and enter the amount.`
                : 'Select the Bank or Cash account and enter the amount.',
              'Submit to update your ledger safely (never edit balances manually).',
            ],
        suggestedAction: {
          type: 'open_transaction_prefill',
          label: manglish ? `Open Pre-filled ${title} →` : `Open Pre-filled ${title} Form →`,
          prefill,
        },
        mode: 'offline_fallback',
        ...(notice ? { notice } : {}),
      };
    }

    // 4. General help / User Manual fallback
    return {
      reply: manglish
        ? 'Vault-il ellam 4 main steps-ilanu work cheyyunnathu: Accounts-il bank/cash add cheyyuka, daily + Income / - Expense / Transfer use cheyyuka, pinne EMIs & Plans-il loans/kuri track cheyyuka.'
        : 'I can guide you step by step on how to add EMIs, loans, kuri/chit funds, savings plans, transfers, or lending in Vault.',
      steps: manglish
        ? [
            'EMIs & Loans (already paid amount ullathu): "EMIs & Plans" -> "+ Add Plan" -> Ongoing tick cheyyu.',
            'Daily varumanam/chelavu: Bottom-right-il + Income / - Expense click cheyyu.',
            'Bank-to-Cash allengil Kadam koduthathu: Transfer button use cheyyu.',
            'Example chodikkam: "60000 laptop EMI 10000 adachu PNB nn pokanam".',
          ]
        : [
            'For EMIs & Loans (new or ongoing): go to "EMIs & Plans" and click "+ Add Plan".',
            'For daily salary or bills: use + Income / - Expense in the quick action bar.',
            'For moving funds between your accounts or lending money: always use Transfer.',
            'Try asking: "I have a ₹60,000 laptop EMI, paid ₹10,000, monthly from PNB".',
          ],
      suggestedAction: {
        type: 'navigate',
        label: manglish ? 'View Full User Guide →' : 'Open User Guide →',
        href: '/guide',
      },
      mode: 'offline_fallback',
      ...(notice ? { notice } : {}),
    };
  }

  /**
   * Maps Gemini's flat JSON schema response into a strictly validated
   * `@vault/shared` `AssistantChatResponse`, stripping any hallucinated IDs.
   */
  static normalizeGeminiResponse(
    raw: RawGeminiOutput,
    safeAccounts: SafeAccountSummary[],
    fallback: AssistantChatResponse
  ): AssistantChatResponse {
    const validAccountIds = new Set(safeAccounts.map((a) => a.id));
    const reply = raw.reply?.trim() || fallback.reply;
    const rawSteps = Array.isArray(raw.steps)
      ? raw.steps.map((s) => s.trim()).filter((s) => s.length > 0).slice(0, 8)
      : [];
    const steps = rawSteps.length > 0 ? rawSteps : fallback.steps;

    let suggestedAction: AssistantSuggestedAction = { type: 'none' };
    const action = raw.suggestedAction;

    if (action?.type === 'navigate' && action.href) {
      const routeCheck = assistantRouteEnum.safeParse(action.href.trim());
      if (routeCheck.success) {
        suggestedAction = {
          type: 'navigate',
          label: action.label?.trim().slice(0, 80) || 'Open Page →',
          href: routeCheck.data,
        };
      }
    } else if (action?.type === 'open_plan_prefill' && action.planKind) {
      const payFromId =
        action.payFromBucketId && validAccountIds.has(action.payFromBucketId.trim())
          ? action.payFromBucketId.trim()
          : undefined;
      suggestedAction = {
        type: 'open_plan_prefill',
        label: action.label?.trim().slice(0, 80) || 'Open Pre-filled Plan Form →',
        prefill: {
          kind: action.planKind,
          name: action.planName?.trim().slice(0, 80) || undefined,
          providerName: action.providerName?.trim().slice(0, 80) || undefined,
          category: action.category?.trim().slice(0, 60) || undefined,
          totalRupees: sanitizeRupeesString(action.totalRupees),
          monthlyRupees: sanitizeRupeesString(action.monthlyRupees),
          totalInstallments: sanitizeIntString(action.totalInstallments),
          alreadyPaidRupees: sanitizeRupeesString(action.alreadyPaidRupees),
          alreadyPaidMonths: sanitizeIntString(action.alreadyPaidMonths),
          isOngoing: typeof action.isOngoing === 'boolean' ? action.isOngoing : undefined,
          payFromBucketId: payFromId,
        },
      };
    } else if (action?.type === 'open_transaction_prefill' && action.txType) {
      const fromId =
        action.fromBucketId && validAccountIds.has(action.fromBucketId.trim())
          ? action.fromBucketId.trim()
          : undefined;
      const toId =
        action.toBucketId && validAccountIds.has(action.toBucketId.trim())
          ? action.toBucketId.trim()
          : undefined;
      suggestedAction = {
        type: 'open_transaction_prefill',
        label: action.label?.trim().slice(0, 80) || 'Open Pre-filled Transaction Form →',
        prefill: {
          txType: action.txType,
          amountRupees: sanitizeRupeesString(action.amountRupees),
          fromBucketId: fromId,
          toBucketId: toId,
          category: action.category?.trim().slice(0, 60) || undefined,
          purpose: action.purpose?.trim().slice(0, 120) || undefined,
        },
      };
    }

    const candidate = {
      reply,
      steps,
      suggestedAction,
      mode: 'gemini' as const,
    };

    const validated = assistantChatResponseSchema.safeParse(candidate);
    if (!validated.success) {
      return { ...fallback, mode: 'gemini' };
    }
    return validated.data;
  }

  /**
   * Builds the privacy-scrubbed Gemini prompt containing only safe account metadata,
   * bounded chat history, and the user's question.
   */
  static buildPromptInput(
    request: AssistantChatRequest,
    safeAccounts: SafeAccountSummary[]
  ): string {
    const accountLines =
      safeAccounts.length > 0
        ? safeAccounts
            .map(
              (acc) =>
                `- id="${acc.id}" name="${acc.name}" type="${acc.type}" owner=${acc.isOwner ? 'viewer' : 'partner_shared'}`
            )
            .join('\n')
        : '- (No active accounts created yet — guide the user to create an account on /buckets first.)';

    const historySection =
      request.history.length > 0
        ? `\nRECENT CONVERSATION:\n${request.history
            .map((h) => `${h.role === 'user' ? 'User' : 'Vault Guide'}: ${h.content}`)
            .join('\n')}\n`
        : '';

    return `SAFE ACCOUNT CATALOG (names & types only — balances intentionally omitted):
${accountLines}
${historySection}
CURRENT USER QUESTION:
${request.message}`;
  }

  /**
   * Main entry point for Vault AI Guide chat.
   * Uses Google Gemini (`@google/genai`) when `GEMINI_API_KEY` is configured,
   * and gracefully falls back to deterministic Vault rule guidance if missing or rate-limited.
   */
  static async askGuide(
    householdId: string,
    viewerId: string,
    request: AssistantChatRequest,
    clientOverride?: AssistantInteractionClient
  ): Promise<AssistantChatResponse> {
    const safeAccounts = await AssistantService.getSafeAccountCatalog(householdId, viewerId);
    const offlineDefault = AssistantService.buildOfflineFallback(request.message, safeAccounts);

    const apiKey = process.env['GEMINI_API_KEY']?.trim();
    if (!clientOverride && !apiKey) {
      return {
        ...offlineDefault,
        notice: 'Using built-in offline Vault Guide (add GEMINI_API_KEY on server for full AI responses).',
      };
    }

    const client: AssistantInteractionClient =
      clientOverride ?? (new GoogleGenAI({ apiKey }) as unknown as AssistantInteractionClient);

    const promptInput = AssistantService.buildPromptInput(request, safeAccounts);
    const modelsToTry = [GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL];
    let lastErrorStatus = 0;

    for (const model of modelsToTry) {
      try {
        const interaction = await client.interactions.create(
          {
            model,
            system_instruction: VAULT_SYSTEM_PROMPT,
            input: promptInput,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: GEMINI_RESPONSE_JSON_SCHEMA,
            },
            generation_config: {
              max_output_tokens: 1200,
            },
          },
          { timeout_ms: GEMINI_REQUEST_TIMEOUT_MS }
        );

        const rawText = interaction.output_text?.trim();
        if (!rawText) {
          continue;
        }

        const cleanedJson = rawText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        const parsedJson = JSON.parse(cleanedJson) as RawGeminiOutput;
        return AssistantService.normalizeGeminiResponse(parsedJson, safeAccounts, offlineDefault);
      } catch (err: unknown) {
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : 0;
        lastErrorStatus = status;
        // On invalid API key / auth failure, do not burn an extra retry
        if (status === 401 || status === 403) {
          break;
        }
      }
    }

    const fallbackNotice =
      lastErrorStatus === 429
        ? 'Gemini free-tier limit reached temporarily — answered using built-in Vault Guide.'
        : 'Gemini is temporarily unavailable — answered using built-in Vault Guide.';

    return {
      ...offlineDefault,
      notice: fallbackNotice,
    };
  }
}
