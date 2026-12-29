import { describe, expect, it } from 'vitest';
import { t } from '@/i18n';
import { hardcodedTexts, messages } from './texts';

const VUE_FILES = Object.entries(
    import.meta.glob<string>(
        [
            '../../pages/{Projects,Project,Error}.vue',
            '../../components/{NamedItemList,NameForm,PageHeading,AppLogo,AppSidebar,NavMain,NavUser,UserInfo}.vue',
            '../../layouts/app/AppSidebarLayout.vue',
        ],
        { query: '?raw', import: 'default', eager: true },
    ),
);

describe('tekstovi stranica i navigacije', () => {
    it('provjera obuhvata sve navedene fajlove', () => {
        expect(VUE_FILES).toHaveLength(12);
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
