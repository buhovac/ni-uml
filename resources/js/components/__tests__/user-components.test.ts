import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import type { Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import NavUser from '../NavUser.vue';
import { SidebarProvider } from '../ui/sidebar';
import UserInfo from '../UserInfo.vue';

const page = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));

vi.mock('@inertiajs/vue3', () => ({ usePage: () => page }));
// Uvozi generisane Wayfinder rute, a za ovaj test nije bitan.
vi.mock('../UserMenuContent.vue', () => ({ default: { render: () => null } }));

const ana = { name: 'Ana Novak', email: 'ana@example.test' };
const render = (component: Component, props = {}) =>
    renderToString(createSSRApp({ render: () => h(component, props) }));
const renderNavUser = () =>
    render({ render: () => h(SidebarProvider, null, () => h(NavUser)) });

beforeEach(() => {
    page.props = {};
});

describe('UserInfo', () => {
    it('prikazuje korisnika', async () => {
        const html = await render(UserInfo, { user: ana, showEmail: true });

        expect(html).toContain('Ana Novak');
        expect(html).toContain('ana@example.test');
    });

    it('bez korisnika ne prikazuje ništa i ne pada', async () => {
        const html = await render(UserInfo, { user: null });

        expect(html.replace(/<!--.*?-->/g, '')).toBe('');
    });
});

describe('NavUser', () => {
    it('prikazuje meni prijavljenog korisnika', async () => {
        page.props = { auth: { user: ana } };

        expect(await renderNavUser()).toContain('Ana Novak');
    });

    it.each([
        ['auth.user je null', { auth: { user: null } }],
        ['nema dijeljenih podataka', {}],
    ])('ne pada kad %s', async (_case, props) => {
        page.props = props;

        expect(await renderNavUser()).not.toContain('sidebar-menu-button');
    });
});
