import { Client } from '@notionhq/client';
import { NextRequest, NextResponse } from 'next/server';

const notion = new Client({ auth: process.env.NOTION_API_KEY });
const LOGS_DB = process.env.NOTION_LOGS_DB!;

// GET care logs (optionally filtered by plant ID)
export async function GET(req: NextRequest) {
  try {
    const plantId = req.nextUrl.searchParams.get('plantId');

    const filter: any = plantId
      ? { property: 'Plant 植物', relation: { contains: plantId } }
      : undefined;

    const response = await notion.databases.query({
      database_id: LOGS_DB,
      filter,
      sorts: [{ property: 'Date 日期', direction: 'descending' }],
      page_size: 20,
    });

    const logs = response.results.map((page: any) => {
      const props = page.properties;
      return {
        id: page.id,
        title: props['Log Entry 日志']?.title?.[0]?.plain_text || '',
        plantId: props['Plant 植物']?.relation?.[0]?.id || null,
        date: props['Date 日期']?.date?.start || null,
        aiSuggestions: props['AI Suggestions AI建议']?.rich_text?.[0]?.plain_text || '',
        tasksCompleted: props['Tasks Completed 已完成任务']?.rich_text?.[0]?.plain_text || '',
        tasksPending: props['Tasks Pending 未完成任务']?.rich_text?.[0]?.plain_text || '',
        actions: props['Actions Taken 已采取行动']?.multi_select?.map((s: any) => s.name) || [],
        notes: props['Notes 备注']?.rich_text?.[0]?.plain_text || '',
        allDone: props['All Done 全部完成']?.checkbox || false,
      };
    });

    return NextResponse.json({ logs });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST — create a care log entry
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, plantId, date, aiSuggestions, tasksCompleted, tasksPending, actions, notes, allDone } = body;

    const properties: any = {
      'Log Entry 日志': { title: [{ text: { content: title } }] },
      'Date 日期': { date: { start: date } },
      'All Done 全部完成': { checkbox: allDone || false },
    };

    if (plantId) {
      properties['Plant 植物'] = { relation: [{ id: plantId }] };
    }
    if (aiSuggestions) {
      properties['AI Suggestions AI建议'] = { rich_text: [{ text: { content: aiSuggestions.slice(0, 2000) } }] };
    }
    if (tasksCompleted) {
      properties['Tasks Completed 已完成任务'] = { rich_text: [{ text: { content: tasksCompleted.slice(0, 2000) } }] };
    }
    if (tasksPending) {
      properties['Tasks Pending 未完成任务'] = { rich_text: [{ text: { content: tasksPending.slice(0, 2000) } }] };
    }
    if (actions && actions.length > 0) {
      properties['Actions Taken 已采取行动'] = { multi_select: actions.map((a: string) => ({ name: a })) };
    }
    if (notes) {
      properties['Notes 备注'] = { rich_text: [{ text: { content: notes.slice(0, 2000) } }] };
    }

    const response = await notion.pages.create({
      parent: { database_id: LOGS_DB },
      properties,
    });

    return NextResponse.json({ id: response.id });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
