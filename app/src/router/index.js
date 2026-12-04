// Modified by David Fernández, 2026. See git history for details.
import Vue from 'vue';
import VueRouter from 'vue-router';
import Search from '@/views/Search.vue';
import Results from '@/views/Results.vue';
import History from '@/views/History.vue';
import AllSearches from '@/views/AllSearches.vue';
import Help from '@/views/Help.vue';

Vue.use(VueRouter);

const routes = [
    {
        path: '/',
        name: 'search',
        component: Search,
        alias: '/search'
    },
    {
        path: '/results',
        name: 'results',
        component: Results
    },
    {
        path: '/history',
        name: 'history',
        component: History
    },
    {
        path: '/allsearches',
        name: 'AllSearches',
        component: AllSearches,
        meta: {
            title: 'All Searches',
        },
    },
    {
        path: '/help',
        name: 'help',
        component: Help
    }
];

const router = new VueRouter({
    mode: 'history',
    base: process.env.BASE_URL,
    routes
});

// Handle redirect from 404.html for GitHub Pages SPA routing
const redirect = new URLSearchParams(window.location.search).get('redirect');
if (redirect) {
    router.replace(redirect);
}

export default router;
