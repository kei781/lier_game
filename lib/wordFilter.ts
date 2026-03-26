/**
 * FR4: 실시간 금칙어 필터링
 * '진짜 주제'와 매칭되는 문자열을 ***로 치환
 */

// 특수문자/공백 제거하여 비교 (우회 방어)
function normalize(str: string): string {
  return str.replace(/[\s\-_.,!?·~]/g, '').toLowerCase();
}

/**
 * 텍스트에서 금칙어(realTopic)를 ***로 마스킹
 * - 대소문자 무시
 * - 공백/특수문자 삽입 우회 기본 방어
 */
export function filterBannedWord(text: string, realTopic: string): string {
  if (!realTopic || !text) return text;

  const topic = realTopic.trim();
  if (topic.length === 0) return text;

  // 1. 일반 매칭: 대소문자 무시
  const escaped = topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let result = text.replace(new RegExp(escaped, 'gi'), '***');

  // 2. 공백/특수문자 삽입 우회 방어
  // "고 양 이" or "고.양.이" 같은 패턴 감지
  if (topic.length >= 2) {
    // 각 글자 사이에 선택적 공백/특수문자 허용하는 패턴 생성
    const chars = [...topic].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const flexPattern = chars.join('[\\s\\-_.,·~]*');
    const flexRegex = new RegExp(flexPattern, 'gi');

    result = result.replace(flexRegex, '***');
  }

  return result;
}
