import { describe, expect, it } from 'vitest';
import { hardcodedTexts, messages } from '@/i18n/__tests__/texts';
import { t } from '../i18n';

const VUE_FILES = Object.entries(
    import.meta.glob<string>(['../**/*.vue', '../../pages/Editor.vue'], {
        query: '?raw',
        import: 'default',
        eager: true,
    }),
);

describe('tekstovi UI-ja', () => {
    it('provjera obuhvata komponente editora', () => {
        expect(VUE_FILES.length).toBeGreaterThan(10);
    });

    it.each(VUE_FILES)('%s nema teksta mimo i18n', (_file, source) => {
        expect(hardcodedTexts(source)).toEqual([]);
    });

    it('en.ts nema praznih ni neprevedenih tekstova', () => {
        for (const text of messages(t)) {
            expect(text).not.toBe('');
            expect(text).not.toMatch(/[čćžšđ]/i);
        }
    });
});
