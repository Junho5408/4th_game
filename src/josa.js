// 조사 고르기: '돌거북이(가)' 처럼 적어 두면 앞 글자의 받침을 보고 알맞은 쪽만 남긴다.
const PAIRS = { '이(가)': ['이', '가'], '을(를)': ['을', '를'], '은(는)': ['은', '는'], '와(과)': ['과', '와'], '(으)로': ['으로', '로'], '이(야)': ['이야', '야'] };
const RE = /([가-힣0-9])([)\]"'”’]*)(이\(가\)|을\(를\)|은\(는\)|와\(과\)|\(으\)로|이\(야\))/g;
const DIGIT = [21, 8, 0, 16, 0, 0, 1, 8, 8, 0]; // 영 일 이 삼 사 오 육 칠 팔 구 의 받침 번호

export function josa(text) {
  return String(text).replace(RE, (m, ch, close, key) => {
    const end = /[0-9]/.test(ch) ? DIGIT[+ch] : (ch.charCodeAt(0) - 0xac00) % 28;
    const [a, b] = PAIRS[key];
    // '(으)로' 는 ㄹ 받침일 때도 '로'
    const hard = key === '(으)로' ? end !== 0 && end !== 8 : end !== 0;
    return ch + close + (hard ? a : b);
  });
}
