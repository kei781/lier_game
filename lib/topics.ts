export interface TopicPair {
  real: string;
  fake: string;
}

export interface TopicCategory {
  name: string;
  emoji: string;
  pairs: TopicPair[];
}

export const TOPIC_CATEGORIES: TopicCategory[] = [
  {
    name: '동물',
    emoji: '🐾',
    pairs: [
      { real: '고양이', fake: '호랑이' },
      { real: '강아지', fake: '늑대' },
      { real: '토끼', fake: '다람쥐' },
      { real: '펭귄', fake: '오리' },
      { real: '독수리', fake: '매' },
      { real: '돌고래', fake: '상어' },
      { real: '판다', fake: '곰' },
      { real: '기린', fake: '사슴' },
    ],
  },
  {
    name: '음식',
    emoji: '🍔',
    pairs: [
      { real: '피자', fake: '파스타' },
      { real: '김치찌개', fake: '된장찌개' },
      { real: '초밥', fake: '사시미' },
      { real: '떡볶이', fake: '라볶이' },
      { real: '햄버거', fake: '샌드위치' },
      { real: '짜장면', fake: '짬뽕' },
      { real: '치킨', fake: '닭갈비' },
      { real: '비빔밥', fake: '볶음밥' },
    ],
  },
  {
    name: '직업',
    emoji: '👨‍💼',
    pairs: [
      { real: '의사', fake: '간호사' },
      { real: '변호사', fake: '검사' },
      { real: '소방관', fake: '경찰관' },
      { real: '교사', fake: '교수' },
      { real: '요리사', fake: '제빵사' },
      { real: '배우', fake: '감독' },
      { real: '기자', fake: '아나운서' },
      { real: '건축가', fake: '인테리어 디자이너' },
    ],
  },
  {
    name: '스포츠',
    emoji: '⚽',
    pairs: [
      { real: '축구', fake: '풋살' },
      { real: '농구', fake: '배구' },
      { real: '야구', fake: '소프트볼' },
      { real: '테니스', fake: '배드민턴' },
      { real: '수영', fake: '다이빙' },
      { real: '태권도', fake: '유도' },
      { real: '골프', fake: '크로켓' },
      { real: '스키', fake: '스노보드' },
    ],
  },
  {
    name: '나라',
    emoji: '🌍',
    pairs: [
      { real: '한국', fake: '일본' },
      { real: '미국', fake: '캐나다' },
      { real: '프랑스', fake: '이탈리아' },
      { real: '브라질', fake: '아르헨티나' },
      { real: '호주', fake: '뉴질랜드' },
      { real: '태국', fake: '베트남' },
      { real: '영국', fake: '아일랜드' },
      { real: '독일', fake: '오스트리아' },
    ],
  },
  {
    name: '영화',
    emoji: '🎬',
    pairs: [
      { real: '어벤져스', fake: '저스티스 리그' },
      { real: '해리포터', fake: '반지의 제왕' },
      { real: '기생충', fake: '올드보이' },
      { real: '인터스텔라', fake: '그래비티' },
      { real: '타이타닉', fake: '노트북' },
      { real: '겨울왕국', fake: '모아나' },
      { real: '매트릭스', fake: '인셉션' },
      { real: '아바타', fake: '트랜스포머' },
    ],
  },
  {
    name: '악기',
    emoji: '🎵',
    pairs: [
      { real: '피아노', fake: '키보드' },
      { real: '기타', fake: '우쿨렐레' },
      { real: '바이올린', fake: '첼로' },
      { real: '드럼', fake: '탬버린' },
      { real: '플루트', fake: '클라리넷' },
      { real: '트럼펫', fake: '트롬본' },
      { real: '하프', fake: '거문고' },
      { real: '색소폰', fake: '오보에' },
    ],
  },
  {
    name: '탈것',
    emoji: '🚗',
    pairs: [
      { real: '자동차', fake: '오토바이' },
      { real: '비행기', fake: '헬리콥터' },
      { real: '지하철', fake: '기차' },
      { real: '자전거', fake: '킥보드' },
      { real: '버스', fake: '택시' },
      { real: '배', fake: '요트' },
      { real: '트럭', fake: '밴' },
      { real: '스쿠터', fake: '세그웨이' },
    ],
  },
  {
    name: '과일',
    emoji: '🍎',
    pairs: [
      { real: '사과', fake: '배' },
      { real: '바나나', fake: '파인애플' },
      { real: '딸기', fake: '체리' },
      { real: '포도', fake: '블루베리' },
      { real: '수박', fake: '멜론' },
      { real: '복숭아', fake: '자두' },
      { real: '귤', fake: '오렌지' },
      { real: '망고', fake: '파파야' },
    ],
  },
  {
    name: '가전제품',
    emoji: '📺',
    pairs: [
      { real: '냉장고', fake: '김치냉장고' },
      { real: '세탁기', fake: '건조기' },
      { real: '에어컨', fake: '선풍기' },
      { real: '전자레인지', fake: '오븐' },
      { real: '청소기', fake: '로봇청소기' },
      { real: 'TV', fake: '모니터' },
      { real: '식기세척기', fake: '음식물처리기' },
      { real: '공기청정기', fake: '가습기' },
    ],
  },
];

// 랜덤 주제 쌍 선택
export function getRandomTopicPair(categoryName?: string): TopicPair {
  let category: TopicCategory;

  if (categoryName) {
    category = TOPIC_CATEGORIES.find((c) => c.name === categoryName) || TOPIC_CATEGORIES[0];
  } else {
    category = TOPIC_CATEGORIES[Math.floor(Math.random() * TOPIC_CATEGORIES.length)];
  }

  return category.pairs[Math.floor(Math.random() * category.pairs.length)];
}
