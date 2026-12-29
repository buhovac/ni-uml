<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { Folder, Settings } from '@lucide/vue';
import { computed } from 'vue';
import AppLogo from '@/components/AppLogo.vue';
import NavMain from '@/components/NavMain.vue';
import NavUser from '@/components/NavUser.vue';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/composables/useCurrentUrl';
import { t } from '@/i18n';
import { edit as settings } from '@/routes/profile';
import { index as projects } from '@/routes/projects';
import type { NavItem } from '@/types';

const { isCurrentOrParentUrl } = useCurrentUrl();

const mainNavItems = computed<NavItem[]>(() => [
    {
        title: t.nav.projects,
        href: projects(),
        icon: Folder,
        isActive: isCurrentOrParentUrl(projects()),
    },
    {
        title: t.nav.settings,
        href: settings(),
        icon: Settings,
        isActive: isCurrentOrParentUrl('/settings'),
    },
]);
</script>

<template>
    <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
            <header>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" as-child>
                            <Link :href="projects()">
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </header>
        </SidebarHeader>

        <SidebarContent>
            <NavMain :items="mainNavItems" />
        </SidebarContent>

        <SidebarFooter>
            <NavUser />
        </SidebarFooter>
    </Sidebar>
    <slot />
</template>
