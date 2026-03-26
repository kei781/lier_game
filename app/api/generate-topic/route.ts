import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getRandomTopicPair } from '@/lib/topics';

const anthropic = new Anthropic();

export async function POST(request: NextRequest) {
  try {
    const { keyword } = await request.json();

    if (!keyword || typeof keyword !== 'string' || keyword.trim().length === 0) {
      return NextResponse.json({ error: '키워드를 입력해주세요.' }, { status: 400 });
    }

    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 200,
      messages: [
        {
          role: 'user',
          content: `"${keyword.trim()}" 주제에서 서로 비슷하지만 미묘하게 다른 두 단어를 생성해줘. 라이어 게임에서 사용할 거라서, 서로 같은 카테고리에 속하지만 헷갈리기 쉬운 단어 쌍이어야 해. JSON 형식으로만 응답해줘: {"real":"진짜단어","fake":"가짜단어"}`,
        },
      ],
    });

    const text = message.content[0].type === 'text' ? message.content[0].text : '';
    const jsonMatch = text.match(/\{[^}]+\}/);

    if (!jsonMatch) {
      // 파싱 실패 시 프리셋 fallback
      const fallback = getRandomTopicPair();
      return NextResponse.json(fallback);
    }

    const parsed = JSON.parse(jsonMatch[0]);

    if (!parsed.real || !parsed.fake) {
      const fallback = getRandomTopicPair();
      return NextResponse.json(fallback);
    }

    return NextResponse.json({ real: parsed.real, fake: parsed.fake });
  } catch {
    // API 실패 시 프리셋에서 랜덤 선택 fallback
    const fallback = getRandomTopicPair();
    return NextResponse.json(fallback);
  }
}
