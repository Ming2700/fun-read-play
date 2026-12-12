import { ok } from '@/lib/http';
import { listGameMetas } from '@/modules/games/registry';

export const runtime = 'nodejs';

export async function GET() {
  return ok(
    listGameMetas().map((g) => ({
      id: g.id,
      title: g.title,
      tagline: g.tagline,
      description: g.description,
      difficulties: g.difficulties,
      controls: g.controls,
      rules: g.rules,
      scoring: g.scoring,
      basePoints: g.basePoints,
      icon: g.icon
    }))
  );
}
