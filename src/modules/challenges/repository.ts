/**
 * 每日挑战
 *
 * 挑战按天生成（确定性算法，同一天所有人看到同一组），
 * 进度按 reader 记录，完成即发积分（幂等键含日期）。
 */
import { exec, query, queryOne } from '@/lib/db';

export interface Challenge {
  id: number;
  day: string;
  kind: 'game' | 'reading';
  title: string;
  description: string | null;
  gameId: string | null;
  target: number;
  reward: number;
}

export interface ChallengeWithProgress extends Challenge {
  best: number;
  completed: boolean;
}

function today(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** 用日期做种子的确定性伪随机，保证同一天生成同一套挑战 */
function seededPick<T>(arr: T[], seed: string, offset = ''): T {
  let h = 0;
  for (const c of seed + offset) h = (h * 31 + c.charCodeAt(0)) % 100000;
  return arr[h % arr.length]!;
}

const GAME_TEMPLATES = [
  { gameId: '2048', title: '2048 冲刺', description: '今日在 2048 中拿到目标分数', target: 1024, reward: 15 },
  { gameId: 'snake', title: '贪吃蛇挑战', description: '今日在贪吃蛇中拿到目标分数', target: 100, reward: 12 },
  { gameId: 'memory', title: '记忆达人', description: '今日在记忆翻牌中拿到目标分数', target: 700, reward: 12 }
];

/** 确保今天的挑战已生成（幂等） */
export function ensureTodayChallenges(now = new Date()): void {
  const day = today(now);
  const existing = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM challenges WHERE day = ?', [day]);
  if (existing && existing.n > 0) return;

  const nowIso = now.toISOString();
  // 每天一个游戏挑战 + 一个阅读挑战
  const game = seededPick(GAME_TEMPLATES, day, 'g');
  exec(
    `INSERT INTO challenges(day, kind, title, description, game_id, target, reward, created_at)
     VALUES (?, 'game', ?, ?, ?, ?, ?, ?)`,
    [day, game.title, game.description, game.gameId, game.target, game.reward, nowIso]
  );

  const readingTarget = 2 + (day.charCodeAt(9) % 2); // 2 或 3 章
  exec(
    `INSERT INTO challenges(day, kind, title, description, game_id, target, reward, created_at)
     VALUES (?, 'reading', ?, ?, NULL, ?, 10, ?)`,
    [day, '今日阅读', `读完 ${readingTarget} 章`, readingTarget, nowIso]
  );
}

function rowsToChallenges(day: string, readerId: string | null): ChallengeWithProgress[] {
  const rows = query<{
    id: number;
    day: string;
    kind: string;
    title: string;
    description: string | null;
    game_id: string | null;
    target: number;
    reward: number;
  }>(
    `SELECT id, day, kind, title, description, game_id, target, reward
       FROM challenges WHERE day = ? ORDER BY kind DESC, id`,
    [day]
  );

  return rows.map((r) => {
    const progress = readerId
      ? queryOne<{ best: number; completed_at: string | null }>(
          'SELECT best, completed_at FROM challenge_progress WHERE reader_id = ? AND challenge_id = ?',
          [readerId, r.id]
        )
      : null;
    return {
      id: r.id,
      day: r.day,
      kind: r.kind as 'game' | 'reading',
      title: r.title,
      description: r.description,
      gameId: r.game_id,
      target: r.target,
      reward: r.reward,
      best: progress?.best ?? 0,
      completed: !!progress?.completed_at
    };
  });
}

export function listToday(readerId: string | null, now = new Date()): ChallengeWithProgress[] {
  ensureTodayChallenges(now);
  return rowsToChallenges(today(now), readerId);
}

/**
 * 上报进度；达到目标则标记完成并返回 true（调用方据此发积分）
 * 只升不降：best 取 max
 */
export function reportProgress(input: {
  readerId: string;
  challengeId: number;
  value: number;
  now?: Date;
}): { completedNow: boolean; challenge: Challenge | null } {
  const row = queryOne<{
    id: number;
    day: string;
    kind: string;
    title: string;
    description: string | null;
    game_id: string | null;
    target: number;
    reward: number;
  }>('SELECT * FROM challenges WHERE id = ?', [input.challengeId]);
  if (!row) return { completedNow: false, challenge: null };

  const existing = queryOne<{ best: number; completed_at: string | null }>(
    'SELECT best, completed_at FROM challenge_progress WHERE reader_id = ? AND challenge_id = ?',
    [input.readerId, input.challengeId]
  );

  const best = Math.max(existing?.best ?? 0, input.value);
  const alreadyDone = !!existing?.completed_at;
  const shouldComplete = !alreadyDone && best >= row.target;
  const completedAt = shouldComplete
    ? (input.now ?? new Date()).toISOString()
    : (existing?.completed_at ?? null);

  if (existing) {
    exec(
      'UPDATE challenge_progress SET best = ?, completed_at = ? WHERE reader_id = ? AND challenge_id = ?',
      [best, completedAt, input.readerId, input.challengeId]
    );
  } else {
    exec(
      'INSERT INTO challenge_progress(reader_id, challenge_id, best, completed_at) VALUES (?, ?, ?, ?)',
      [input.readerId, input.challengeId, best, completedAt]
    );
  }

  return {
    completedNow: shouldComplete,
    challenge: {
      id: row.id,
      day: row.day,
      kind: row.kind as 'game' | 'reading',
      title: row.title,
      description: row.description,
      gameId: row.game_id,
      target: row.target,
      reward: row.reward
    }
  };
}
