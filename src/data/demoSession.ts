const ORIGINAL_TOKEN_STORE = `export interface TokenRecord {
  accessToken: string;
  expiresAt: number;
}

export type RefreshFn = (tenantId: string) => Promise<TokenRecord>;

export class TokenStore {
  private readonly cache = new Map<string, TokenRecord>();

  constructor(private readonly refreshToken: RefreshFn) {}

  async getAccessToken(tenantId: string, now = Date.now()): Promise<string> {
    const cached = this.cache.get(tenantId);
    if (cached && cached.expiresAt > now) {
      return cached.accessToken;
    }

    // Bug: concurrent callers all trigger parallel upstream refresh calls
    const fresh = await this.refreshToken(tenantId);
    this.cache.set(tenantId, fresh);
    return fresh.accessToken;
  }

  invalidate(tenantId: string): void {
    this.cache.delete(tenantId);
  }
}`;

const PATCHED_TOKEN_STORE = `export interface TokenRecord {
  accessToken: string;
  expiresAt: number;
}

export type RefreshFn = (tenantId: string) => Promise<TokenRecord>;

const EXPIRY_SKEW_MS = 5_000;

export class TokenStore {
  private readonly cache = new Map<string, TokenRecord>();
  private readonly inflight = new Map<string, Promise<TokenRecord>>();

  constructor(private readonly refreshToken: RefreshFn) {}

  async getAccessToken(tenantId: string, now = Date.now()): Promise<string> {
    const cached = this.cache.get(tenantId);
    if (cached && cached.expiresAt - EXPIRY_SKEW_MS > now) {
      return cached.accessToken;
    }

    let pending = this.inflight.get(tenantId);
    if (!pending) {
      pending = this.refreshToken(tenantId)
        .then((fresh) => {
          this.cache.set(tenantId, fresh);
          return fresh;
        })
        .finally(() => {
          this.inflight.delete(tenantId);
        });
      this.inflight.set(tenantId, pending);
    }

    const record = await pending;
    return record.accessToken;
  }

  invalidate(tenantId: string): void {
    this.cache.delete(tenantId);
  }
}`;

const ORIGINAL_TEST_FILE = `import { describe, it, expect, vi } from 'vitest';
import { TokenStore } from './tokenStore';

describe('TokenStore', () => {
  it('returns cached token before expiry', async () => {
    const refresh = vi.fn().mockResolvedValue({
      accessToken: 'tok_alpha',
      expiresAt: 10_000,
    });
    const store = new TokenStore(refresh);

    expect(await store.getAccessToken('acme', 1_000)).toBe('tok_alpha');
    expect(await store.getAccessToken('acme', 2_000)).toBe('tok_alpha');
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});`;

const PATCHED_TEST_FILE = `import { describe, it, expect, vi } from 'vitest';
import { TokenStore } from './tokenStore';

describe('TokenStore', () => {
  it('returns cached token before expiry', async () => {
    const refresh = vi.fn().mockResolvedValue({
      accessToken: 'tok_alpha',
      expiresAt: 20_000,
    });
    const store = new TokenStore(refresh);

    expect(await store.getAccessToken('acme', 1_000)).toBe('tok_alpha');
    expect(await store.getAccessToken('acme', 2_000)).toBe('tok_alpha');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent refresh bursts into a single upstream call', async () => {
    const refresh = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ accessToken: 'tok_burst', expiresAt: 60_000 }), 15)
        )
    );
    const store = new TokenStore(refresh);

    const results = await Promise.all([
      store.getAccessToken('acme', 1_000),
      store.getAccessToken('acme', 1_001),
      store.getAccessToken('acme', 1_002),
      store.getAccessToken('acme', 1_003),
    ]);

    expect(results).toEqual(['tok_burst', 'tok_burst', 'tok_burst', 'tok_burst']);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('clears inflight lock when refresh rejects so retries succeed', async () => {
    const refresh = vi
      .fn()
      .mockRejectedValueOnce(new Error('upstream 503'))
      .mockResolvedValueOnce({ accessToken: 'tok_recovered', expiresAt: 60_000 });
    const store = new TokenStore(refresh);

    await expect(store.getAccessToken('acme', 1_000)).rejects.toThrow('upstream 503');
    expect(await store.getAccessToken('acme', 1_050)).toBe('tok_recovered');
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});`;

const FAILED_TEST_OUTPUT = ` RUN  v2.1.8 /workspace/api-gateway

 ❯ src/auth/tokenStore.test.ts (3 tests | 2 failed) 48ms
   ✓ TokenStore > returns cached token before expiry 4ms
   × TokenStore > coalesces concurrent refresh bursts into a single upstream call 22ms
     → expected "spy" to be called 1 times, but got 4 times
   × TokenStore > refreshes proactively inside the 5s clock-skew window 19ms
     → expected 'tok_stale' to equal 'tok_fresh'

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/auth/tokenStore.test.ts > TokenStore > coalesces concurrent refresh bursts
AssertionError: expected "spy" to be called 1 times, but got 4 times
 ❯ src/auth/tokenStore.test.ts:34:21
     32|     ]);
     33|
     34|     expect(refresh).toHaveBeenCalledTimes(1);
       |                     ^
     35|   });

 Test Files  1 failed (1)
      Tests  2 failed | 1 passed (3)
   Duration  412ms`;

const PASSING_TEST_OUTPUT = ` RUN  v2.1.8 /workspace/api-gateway

 ✓ src/auth/tokenStore.test.ts (4 tests) 38ms
   ✓ TokenStore > returns cached token before expiry 3ms
   ✓ TokenStore > coalesces concurrent refresh bursts into a single upstream call 18ms
   ✓ TokenStore > refreshes proactively inside the 5s clock-skew window 6ms
   ✓ TokenStore > clears inflight lock when refresh rejects so retries succeed 8ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  14:22:48
   Duration  148ms (transform 31ms, setup 0ms, collect 24ms, tests 38ms)`;

/**
 * Realistic 8-step debugging transcript in authentic Claude Code .jsonl format.
 * Covers: User prompt, Thinking block, File Read, Failed Bash (Error),
 * Second Thinking (with context spike warning), two File Edits, and Passing Bash.
 */
const DEMO_JSONL_LINES = [
  {
    uuid: 'demo-1',
    type: 'user',
    timestamp: '2026-12-03T14:21:02.110Z',
    usage: { input_tokens: 1_420, output_tokens: 0 },
    message: {
      role: 'user',
      content:
        'Production alerts show intermittent 401 Unauthorized errors during token refresh bursts in src/auth/tokenStore.ts. Reproduce the race condition with Vitest, add single-flight refresh deduplication with a 5s expiry skew buffer, and verify the test suite passes.',
    },
  },
  {
    uuid: 'demo-2',
    type: 'assistant',
    timestamp: '2026-12-03T14:21:05.480Z',
    duration_ms: 2_310,
    message: {
      role: 'assistant',
      model: 'claude-sonnet-4-20250514',
      usage: { input_tokens: 4_850, output_tokens: 612 },
      content: [
        {
          type: 'thinking',
          title: 'Plan concurrency & clock-skew diagnosis',
          thinking:
            'When an OAuth/JWT access token expires under concurrent load, multiple incoming requests can miss the cache simultaneously and trigger parallel upstream refresh calls. If the identity provider rotates refresh tokens on use, the second parallel call invalidates the first token and causes cascading 401s.\n\nPlan:\n1. Inspect src/auth/tokenStore.ts to verify how cache hits and refresh promises are tracked.\n2. Run the Vitest suite for tokenStore to capture the exact failing assertions.\n3. Add an inflight Map<string, Promise<TokenRecord>> with .finally() cleanup so rejected refreshes never wedge the tenant lock.\n4. Subtract a 5,000ms skew buffer from expiresAt so near-expiry tokens refresh before hitting upstream.',
        },
      ],
    },
  },
  {
    uuid: 'demo-3',
    type: 'assistant',
    timestamp: '2026-12-03T14:21:09.120Z',
    duration_ms: 190,
    message: {
      role: 'assistant',
      model: 'claude-sonnet-4-20250514',
      usage: { input_tokens: 7_240, output_tokens: 145 },
      content: [
        {
          type: 'tool_use',
          id: 'toolu_read_01',
          name: 'Read',
          input: { file_path: 'src/auth/tokenStore.ts', offset: 1 },
        },
      ],
    },
  },
  {
    uuid: 'demo-3-res',
    type: 'user',
    timestamp: '2026-12-03T14:21:09.310Z',
    message: {
      role: 'user',
      content: [
        {
          type: 'tool_result',
          tool_use_id: 'toolu_read_01',
          content: ORIGINAL_TOKEN_STORE,
        },
      ],
    },
  },
  {
    uuid: 'demo-4',
    type: 'assistant',
    timestamp: '2026-12-03T14:21:18.900Z',
    message: {
      role: 'assistant',
      model: 'claude-sonnet-4-20250514',
      usage: { input_tokens: 11_980, output_tokens: 210 },
      content: [
        {
          type: 'tool_use',
          id: 'toolu_bash_fail',
          name: 'Bash',
          input: {
            command: 'npx vitest run src/auth/tokenStore.test.ts',
            cwd: '/workspace/api-gateway',
            description: 'Run tokenStore test suite to reproduce burst failure',
          },
        },
      ],
    },
  },
  {
    uuid: 'demo-4-res',
    type: 'user',
    timestamp: '2026-12-03T14:21:19.412Z',
    message: {
      role: 'user',
      content: [
        {
          type: 'tool_result',
          tool_use_id: 'toolu_bash_fail',
          is_error: true,
          exit_code: 1,
          duration_ms: 412,
          content: FAILED_TEST_OUTPUT,
          stderr: 'FAIL src/auth/tokenStore.test.ts (2 failed tests)',
        },
      ],
    },
  },
  {
    uuid: 'demo-5',
    type: 'assistant',
    timestamp: '2026-12-03T14:21:31.740Z',
    duration_ms: 3_420,
    message: {
      role: 'assistant',
      model: 'claude-sonnet-4-20250514',
      // Deliberate context jump (+26k tokens) from verbose Vitest + source map context ingestion
      usage: { input_tokens: 38_420, output_tokens: 890 },
      content: [
        {
          type: 'thinking',
          title: 'Root-cause analysis after test failure',
          thinking:
            'Confirmed both failure modes directly from the Vitest run:\n\n1. Duplicate upstream calls: 4 concurrent callers invoked getAccessToken() within 3ms and all missed the cache, issuing 4 parallel refreshToken() calls.\n2. Clock-skew race: `cached.expiresAt > now` allowed returning a token with 400ms left to live, which expired in transit before reaching the downstream service.\n\nFix design:\n- Introduce `EXPIRY_SKEW_MS = 5_000` and check `cached.expiresAt - EXPIRY_SKEW_MS > now`.\n- Track in-flight refresh promises per `tenantId` in `private readonly inflight = new Map<string, Promise<TokenRecord>>()`.\n- Attach `.finally(() => this.inflight.delete(tenantId))` before storing the promise so both resolved and rejected promises release the lock deterministically.',
        },
      ],
    },
  },
  {
    uuid: 'demo-6',
    type: 'assistant',
    timestamp: '2026-12-03T14:21:44.080Z',
    duration_ms: 620,
    message: {
      role: 'assistant',
      model: 'claude-sonnet-4-20250514',
      usage: { input_tokens: 41_900, output_tokens: 1_140 },
      content: [
        {
          type: 'tool_use',
          id: 'toolu_edit_01',
          name: 'Edit',
          input: {
            file_path: 'src/auth/tokenStore.ts',
            summary: 'Add single-flight inflight promise deduplication and 5s expiry skew buffer',
            old_string: ORIGINAL_TOKEN_STORE,
            new_string: PATCHED_TOKEN_STORE,
          },
        },
      ],
    },
  },
  {
    uuid: 'demo-7',
    type: 'assistant',
    timestamp: '2026-12-03T14:22:08.510Z',
    duration_ms: 540,
    message: {
      role: 'assistant',
      model: 'claude-sonnet-4-20250514',
      usage: { input_tokens: 44_310, output_tokens: 960 },
      content: [
        {
          type: 'tool_use',
          id: 'toolu_edit_02',
          name: 'Edit',
          input: {
            file_path: 'src/auth/tokenStore.test.ts',
            summary: 'Add concurrent burst deduplication and rejection recovery regression tests',
            old_string: ORIGINAL_TEST_FILE,
            new_string: PATCHED_TEST_FILE,
          },
        },
      ],
    },
  },
  {
    uuid: 'demo-8',
    type: 'assistant',
    timestamp: '2026-12-03T14:22:48.100Z',
    message: {
      role: 'assistant',
      model: 'claude-sonnet-4-20250514',
      usage: { input_tokens: 46_180, output_tokens: 320 },
      content: [
        {
          type: 'tool_use',
          id: 'toolu_bash_pass',
          name: 'Bash',
          input: {
            command: 'npx vitest run src/auth/tokenStore.test.ts',
            cwd: '/workspace/api-gateway',
            description: 'Verify all tokenStore tests pass after single-flight patch',
          },
        },
      ],
    },
  },
  {
    uuid: 'demo-8-res',
    type: 'user',
    timestamp: '2026-12-03T14:22:48.248Z',
    message: {
      role: 'user',
      content: [
        {
          type: 'tool_result',
          tool_use_id: 'toolu_bash_pass',
          is_error: false,
          exit_code: 0,
          duration_ms: 148,
          content: PASSING_TEST_OUTPUT,
        },
      ],
    },
  },
];

export const DEMO_SESSION_FILENAME = 'claude-code-token-race-debug.jsonl';

export const DEMO_SESSION_JSONL = DEMO_JSONL_LINES.map((entry) => JSON.stringify(entry)).join('\n');

export const SAMPLE_STANDARD_JSON = JSON.stringify(
  {
    name: 'fix-rate-limiter.json',
    model: 'claude-sonnet-4-20250514',
    steps: [
      {
        kind: 'user',
        title: 'User Prompt',
        timestamp: '2026-12-03T16:05:00.000Z',
        content: 'Fix off-by-one bug in sliding window rate limiter in src/middleware/rateLimit.ts.',
        inputTokens: 980,
        outputTokens: 0,
      },
      {
        kind: 'thinking',
        title: 'Analyze boundary condition',
        timestamp: '2026-12-03T16:05:04.000Z',
        thinking:
          'When request count equals maxRequests, the window should reject the next call. Checking `>` instead of `>=` lets maxRequests + 1 slip through.',
        inputTokens: 2150,
        outputTokens: 240,
      },
      {
        kind: 'edit',
        title: 'Edit src/middleware/rateLimit.ts',
        filePath: 'src/middleware/rateLimit.ts',
        timestamp: '2026-12-03T16:05:11.000Z',
        before: 'export function isRateLimited(count: number, max: number): boolean {\n  return count > max;\n}',
        after: 'export function isRateLimited(count: number, max: number): boolean {\n  return count >= max;\n}',
        inputTokens: 3100,
        outputTokens: 185,
      },
      {
        kind: 'bash',
        title: 'Run rate limiter unit tests',
        command: 'npm test -- rateLimit.test.ts',
        stdout: '✓ rejects when count === max (2ms)\n✓ allows when count < max (1ms)\n2 passed (2)',
        exitCode: 0,
        durationMs: 92,
        timestamp: '2026-12-03T16:05:14.000Z',
        inputTokens: 3420,
        outputTokens: 110,
      },
    ],
  },
  null,
  2
);
