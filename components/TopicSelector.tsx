'use client';

import { useState } from 'react';
import { TOPIC_CATEGORIES } from '@/lib/topics';

interface TopicSelectorProps {
  onStart: (category: string | null, customKeyword?: string) => void;
  disabled: boolean;
  playerCount: number;
}

export default function TopicSelector({ onStart, disabled, playerCount }: TopicSelectorProps) {
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [customKeyword, setCustomKeyword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleStartPreset = () => {
    onStart(selectedCategory);
  };

  const handleStartCustom = async () => {
    if (!customKeyword.trim()) return;
    setLoading(true);

    try {
      const res = await fetch('/api/generate-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: customKeyword.trim() }),
      });
      const data = await res.json();
      if (data.real && data.fake) {
        // AI가 생성한 주제 쌍을 서버에 직접 전달
        onStart(null, JSON.stringify(data));
      } else {
        onStart(null); // fallback: 랜덤
      }
    } catch {
      onStart(null); // fallback: 랜덤
    } finally {
      setLoading(false);
    }
  };

  const canStart = playerCount >= 3;

  return (
    <div className="space-y-3">
      {/* 모드 탭 */}
      <div className="flex border-b border-foreground/20">
        <button
          onClick={() => setMode('preset')}
          className={`flex-1 py-2 text-xs font-medium border-b-2 transition ${
            mode === 'preset'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-foreground/50'
          }`}
        >
          프리셋
        </button>
        <button
          onClick={() => setMode('custom')}
          className={`flex-1 py-2 text-xs font-medium border-b-2 transition ${
            mode === 'custom'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-foreground/50'
          }`}
        >
          AI 커스텀
        </button>
      </div>

      {mode === 'preset' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5">
            {TOPIC_CATEGORIES.map((cat) => (
              <button
                key={cat.name}
                onClick={() => setSelectedCategory(cat.name === selectedCategory ? null : cat.name)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-left transition text-sm ${
                  selectedCategory === cat.name
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-foreground/10 hover:border-foreground/30'
                }`}
              >
                <span>{cat.emoji}</span>
                <span className="font-medium text-xs">{cat.name}</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-foreground/40 text-center">
            {selectedCategory ? `${selectedCategory} 카테고리에서 랜덤 주제` : '카테고리 미선택 시 전체에서 랜덤'}
          </p>
          <button
            onClick={handleStartPreset}
            disabled={disabled || !canStart}
            className="w-full py-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {!canStart
              ? `최소 3명 필요 (현재 ${playerCount}명)`
              : '게임 시작'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={customKeyword}
              onChange={(e) => setCustomKeyword(e.target.value)}
              placeholder="키워드 입력 (예: 한국 음식)"
              className="flex-1 px-3 py-2 rounded-lg border border-foreground/20 bg-background text-foreground text-sm placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
              onKeyDown={(e) => e.key === 'Enter' && canStart && handleStartCustom()}
            />
          </div>
          <button
            onClick={handleStartCustom}
            disabled={disabled || !canStart || loading || !customKeyword.trim()}
            className="w-full py-3 rounded-lg bg-purple-600 text-white font-semibold hover:bg-purple-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {!canStart
              ? `최소 3명 필요 (현재 ${playerCount}명)`
              : loading
              ? 'AI 생성 중...'
              : 'AI 주제로 게임 시작'}
          </button>
        </div>
      )}
    </div>
  );
}
