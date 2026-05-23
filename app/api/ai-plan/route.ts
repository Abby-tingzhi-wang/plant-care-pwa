import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Determine season for Melbourne (Southern Hemisphere)
function getSeason(): { en: string; cn: string; code: string } {
  const month = new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return { en: 'Autumn', cn: '秋季', code: 'autumn' };
  if (month >= 6 && month <= 8) return { en: 'Winter', cn: '冬季', code: 'winter' };
  if (month >= 9 && month <= 11) return { en: 'Spring', cn: '春季', code: 'spring' };
  return { en: 'Summer', cn: '夏季', code: 'summer' };
}

function getSeasonalGuidance(code: string): string {
  const guides: Record<string, string> = {
    summer: 'Summer: Active growth. Increase watering, fertilize every 2-4 weeks. Watch for sunburn and pests. High evaporation. 夏季：生长旺盛，增加浇水，每2-4周施肥，注意防晒防虫。',
    autumn: 'Autumn: Growth slows. Gradually reduce watering and fertilizing. Last repotting window. 秋季：生长放缓，逐渐减少浇水施肥，最后分盆机会。',
    winter: 'Winter: Dormancy. Reduce watering 50-70%. Do NOT fertilize tropical plants. Avoid repotting. Watch for root rot. 冬季：休眠期，减少浇水50-70%，热带植物不施肥，避免分盆，防烂根。',
    spring: 'Spring: Growth resumes. Increase watering gradually. Start fertilizing (diluted). Good for repotting and pruning. 春季：恢复生长，逐渐增加浇水，开始施肥（先稀释），适合分盆修剪。',
  };
  return guides[code] || guides.summer;
}

// POST — generate AI care plan
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { plant, careHistory } = body;
    const season = getSeason();
    const today = new Date();

    const daysSinceWater = plant.lastWatered
      ? Math.floor((today.getTime() - new Date(plant.lastWatered).getTime()) / 86400000)
      : null;
    const daysSinceFert = plant.lastFertilized
      ? Math.floor((today.getTime() - new Date(plant.lastFertilized).getTime()) / 86400000)
      : null;
    const daysSinceRepot = plant.lastRepotted
      ? Math.floor((today.getTime() - new Date(plant.lastRepotted).getTime()) / 86400000)
      : null;

    const historyStr = careHistory && careHistory.length > 0
      ? careHistory.map((h: any) => `- ${h.title} (${h.date}): completed=[${h.tasksCompleted}] pending=[${h.tasksPending}] actions=[${h.actions?.join(',')}]`).join('\n')
      : 'No previous records.';

    const prompt = `You are a professional horticulturist (植物学家). Provide SCIENCE-BASED care recommendations.

## Plant
- Name: ${plant.nickname} (${plant.speciesEn} / ${plant.speciesCn})
- Watering frequency: every ${plant.waterDays} days
- Fertilizing frequency: every ${plant.fertDays} days
- Last watered: ${plant.lastWatered || 'unknown'} (${daysSinceWater !== null ? daysSinceWater + ' days ago' : 'unknown'})
- Last fertilized: ${plant.lastFertilized || 'unknown'} (${daysSinceFert !== null ? daysSinceFert + ' days ago' : 'unknown'})
- Last repotted: ${plant.lastRepotted || 'unknown'} (${daysSinceRepot !== null ? daysSinceRepot + ' days ago' : 'unknown'})
- Status: ${plant.status}
- Light: ${plant.light || 'unknown'}
- Pot: ${plant.potSize || 'unknown'} inches

## Season (Southern Hemisphere — Melbourne)
${season.en} ${season.cn} (Month: ${today.getMonth() + 1})
${getSeasonalGuidance(season.code)}

## All previous care records
${historyStr}

## Rules
1. Season OVERRIDES user-set frequency. In winter: extend watering intervals, NO fertilizer for tropicals.
2. Calculate exact timing. Don't recommend something done in last 3 days.
3. Repotting: only spring/early summer. Never winter.
4. Be species-specific. Succulents ≠ tropical foliage.
5. If frequency seems wrong for season, suggest adjusting it with scientific reasoning.

Return ONLY a JSON array of 3-5 items:
[{"task_en":"...","task_cn":"...","priority":"high|medium|low","reason_en":"...","reason_cn":"..."}]`;

    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].type === 'text' ? message.content[0].text : '';
    let tasks = [];
    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (jsonMatch) tasks = JSON.parse(jsonMatch[0]);
    } catch {
      tasks = [
        { task_en: 'Check soil moisture before watering', task_cn: '浇水前检查土壤湿度', priority: 'high', reason_en: 'Always verify before watering', reason_cn: '浇水前务必确认' },
        { task_en: 'Rotate pot 90°', task_cn: '转盆90°', priority: 'medium', reason_en: 'Even light exposure', reason_cn: '均匀光照' },
      ];
    }

    return NextResponse.json({
      tasks,
      season: season,
      meta: {
        daysSinceWater,
        daysSinceFert,
        daysSinceRepot,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Also: determine frequency for new plants
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { speciesEn, speciesCn, light, potSize } = body;
    const season = getSeason();

    const prompt = `You are a horticulturist. Determine watering and fertilizing frequency for:
Species: ${speciesEn || speciesCn}
Season (Melbourne, Southern Hemisphere): ${season.en} (Month: ${new Date().getMonth() + 1})
Light: ${light || 'unknown'}
Pot: ${potSize || 'unknown'} inches

Return ONLY JSON: {"water_days":number,"fert_days":number,"water_reason_en":"...","water_reason_cn":"...","fert_reason_en":"...","fert_reason_cn":"..."}
Set fert_days to 0 if fertilizing is not recommended this season.`;

    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].type === 'text' ? message.content[0].text : '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const freq = jsonMatch ? JSON.parse(jsonMatch[0]) : { water_days: 7, fert_days: 30 };

    return NextResponse.json(freq);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
