import { Client } from '@notionhq/client';
import { NextRequest, NextResponse } from 'next/server';

const notion = new Client({ auth: process.env.NOTION_API_KEY });
const PLANTS_DB = process.env.NOTION_PLANTS_DB!;

// GET all plants
export async function GET() {
  try {
    const response = await notion.databases.query({
      database_id: PLANTS_DB,
      sorts: [{ property: 'Nickname 小名', direction: 'ascending' }],
    });

    const plants = response.results.map((page: any) => {
      const props = page.properties;
      return {
        id: page.id,
        nickname: props['Nickname 小名']?.title?.[0]?.plain_text || '',
        speciesCn: props['Species 品种']?.rich_text?.[0]?.plain_text || '',
        speciesEn: props['Species EN']?.rich_text?.[0]?.plain_text || '',
        waterDays: props['Watering Frequency Days 浇水周期(天)']?.number || 7,
        fertDays: props['Fertilize Frequency Days 施肥周期(天)']?.number || 30,
        lastWatered: props['Last Watered 上次浇水']?.date?.start || null,
        lastFertilized: props['Last Fertilized 上次施肥']?.date?.start || null,
        lastRepotted: props['Last Repotted 上次分盆']?.date?.start || null,
        status: props['Status 状态']?.select?.name || 'Healthy 健康',
        light: props['Light Preference 光照偏好']?.select?.name || '',
        potSize: props['Pot Size 盆径(inch)']?.number || 0,
        photo: props['Photo 照片']?.files?.[0]?.file?.url || props['Photo 照片']?.files?.[0]?.external?.url || null,
      };
    });

    return NextResponse.json({ plants });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST — add a new plant
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { nickname, speciesCn, speciesEn, waterDays, fertDays, light, potSize } = body;
    const today = new Date().toISOString().split('T')[0];

    const response = await notion.pages.create({
      parent: { database_id: PLANTS_DB },
      properties: {
        'Nickname 小名': { title: [{ text: { content: nickname } }] },
        'Species 品种': { rich_text: [{ text: { content: speciesCn || '' } }] },
        'Species EN': { rich_text: [{ text: { content: speciesEn || '' } }] },
        'Watering Frequency Days 浇水周期(天)': { number: waterDays },
        'Fertilize Frequency Days 施肥周期(天)': { number: fertDays },
        'Light Preference 光照偏好': { select: { name: light || 'Bright Indirect 明亮散射' } },
        'Pot Size 盆径(inch)': { number: potSize || 0 },
        'Status 状态': { select: { name: 'Healthy 健康' } },
        'Last Watered 上次浇水': { date: { start: today } },
        'Last Fertilized 上次施肥': { date: { start: today } },
      },
    });

    return NextResponse.json({ id: response.id });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH — update a plant (e.g. after watering)
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { pageId, properties } = body;

    // Build Notion property updates
    const notionProps: any = {};
    if (properties.lastWatered) {
      notionProps['Last Watered 上次浇水'] = { date: { start: properties.lastWatered } };
    }
    if (properties.lastFertilized) {
      notionProps['Last Fertilized 上次施肥'] = { date: { start: properties.lastFertilized } };
    }
    if (properties.lastRepotted) {
      notionProps['Last Repotted 上次分盆'] = { date: { start: properties.lastRepotted } };
    }
    if (properties.status) {
      notionProps['Status 状态'] = { select: { name: properties.status } };
    }
    if (properties.waterDays) {
      notionProps['Watering Frequency Days 浇水周期(天)'] = { number: properties.waterDays };
    }
    if (properties.fertDays) {
      notionProps['Fertilize Frequency Days 施肥周期(天)'] = { number: properties.fertDays };
    }

    await notion.pages.update({ page_id: pageId, properties: notionProps });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
