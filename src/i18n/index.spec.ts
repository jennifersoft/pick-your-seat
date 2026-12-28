import { expect, it } from 'vitest';
import { resolveLocale } from './index';

it('공유 링크, 직접 선택한 언어, 브라우저의 지원 언어 순서로 표시한다', () => {
    expect(resolveLocale('ko', 'en', ['en-US'])).toBe('ko');
    expect(resolveLocale('en', 'ko', ['ko-KR'])).toBe('en');
    expect(resolveLocale(null, 'ko', ['en'])).toBe('ko');
    expect(resolveLocale(null, null, ['en-GB', 'ko'])).toBe('en');
    expect(resolveLocale('invalid', null, ['fr', 'ko-KR', 'en'])).toBe('ko');
    expect(resolveLocale('constructor', '__proto__', ['ja'])).toBe('en');
});
