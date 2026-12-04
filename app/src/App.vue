<template>
    <v-app>
        <v-navigation-drawer
            v-model="drawer"
            app
        >
            <v-list dense>
                <router-link to="/">
                    <v-list-item @click="0">
                        <v-list-item-action>
                            <v-icon medium>
                                {{ icons.microphone }}
                            </v-icon>
                        </v-list-item-action>
                        <v-list-item-content>
                            <v-list-item-title class="navBarEntry">
                                Search
                            </v-list-item-title>
                        </v-list-item-content>
                    </v-list-item>
                </router-link>

                <router-link to="/results">
                    <v-list-item @click="0">
                        <v-list-item-action>
                            <v-icon medium>
                                {{ icons.formatListBulleted }}
                            </v-icon>
                        </v-list-item-action>
                        <v-list-item-content>
                            <v-list-item-title class="navBarEntry">
                                Results
                            </v-list-item-title>
                        </v-list-item-content>
                    </v-list-item>
                </router-link>

                <router-link to="/history">
                    <v-list-item @click="0">
                        <v-list-item-action>
                            <v-icon medium>
                                {{ icons.history }}
                            </v-icon>
                        </v-list-item-action>
                        <v-list-item-content>
                            <v-list-item-title class="navBarEntry">
                                History
                            </v-list-item-title>
                        </v-list-item-content>
                    </v-list-item>
                </router-link>

                <router-link to="/allsearches">
                    <v-list-item @click="0">
                        <v-list-item-action>
                            <v-icon medium>
                                {{ icons.allSearches }}
                            </v-icon>
                        </v-list-item-action>
                        <v-list-item-content>
                            <v-list-item-title class="navBarEntry">
                                All Searches
                            </v-list-item-title>
                        </v-list-item-content>
                    </v-list-item>
                </router-link>

                <router-link to="/help">
                    <v-list-item @click="0">
                        <v-list-item-action>
                            <v-icon medium>
                                {{ icons.help }}
                            </v-icon>
                        </v-list-item-action>
                        <v-list-item-content>
                            <v-list-item-title class="navBarEntry">
                                About
                            </v-list-item-title>
                        </v-list-item-content>
                    </v-list-item>
                </router-link>
            </v-list>
        </v-navigation-drawer>

        <v-app-bar
            app
            color="white"
            elevate-on-scroll
        >
            <v-icon
                v-if="hamburgerState === hamburgerStates.hamburger"
                color="primary"
                @click.stop="drawer = !drawer"
            >
                {{ icons.menu }}
            </v-icon>
            <v-icon
                v-else-if="hamburgerState === hamburgerStates.back"
                color="primary"
                @click="hamburgerBack"
            >
                {{ icons.chevronLeft }}
            </v-icon>
            <v-icon
                v-else-if="hamburgerState === hamburgerStates.cancel"
                color="primary"
                @click="hamburgerCancel"
            >
                {{ icons.close }}
            </v-icon>
        </v-app-bar>

        <v-main>
            <router-view />
        </v-main>
    </v-app>
</template>

<script>
import ffBackend from '@/services/backend.js';
import store from '@/services/store.js';
import eventBus from '@/eventBus.js';
import router from '@/router/index.js';
import {
    mdiChevronLeft,
    mdiClose,
    mdiDownload,
    mdiFormatListBulleted,
    mdiHelpCircleOutline,
    mdiHistory,
    mdiMagnify,
    mdiMenu,
    mdiMicrophone,
    // mdiShareVariant,
} from '@mdi/js';
import utils from '@/js/utils.js';

export default {
    name: 'App',

    data: () => ({
        drawer: null,
        menu: null,
        hamburgerStates: {
            hamburger: 'hamburger',
            back: 'back',
            cancel: 'cancel',
        },
        hamburgerState: 'hamburger',
        icons: {
            chevronLeft: mdiChevronLeft,
            close: mdiClose,
            download: mdiDownload,
            formatListBulleted: mdiFormatListBulleted,
            help: mdiHelpCircleOutline,
            history: mdiHistory,
            allSearches: mdiMagnify,
            menu: mdiMenu,
            microphone: mdiMicrophone,
            // shareVariant: mdiShareVariant,
        },
        isPWA: utils.checkStandalone(),
    }),

    mounted() {
        initSetup().then();

        // We cannot interrupt long-running queries in WASM, so we prevent
        // the user from navigating to different pages while recording or
        // working. Otherwise, they could trigger concurrent requests.
        eventBus.$on('setSearchState', () => {
            if (store.isReady()) {
                if (this.hamburgerState === this.hamburgerStates.cancel) {
                    this.hamburgerState = this.hamburgerStates.hamburger;
                }
            } else {
                this.hamburgerState = this.hamburgerStates.cancel;
            }
        });

        // When a result row opens a child view, show a back arrow.
        eventBus.$on('childViewActivated', () => {
            this.hamburgerState = this.hamburgerStates.back;
        });

        // Restore the menu icon when returning to a parent view.
        eventBus.$on('parentViewActivated', () => {
            this.hamburgerState = this.hamburgerStates.hamburger;
        });

        eventBus.$on('indexLoaded', () => {
            store.state.indexLoaded = true;
        });
    },

    methods: {
        hamburgerBack() {
            router.back();
        },

        hamburgerCancel() {
            const result = window.confirm('Cancel this search?');

            if (result) {
                window.location.reload(false);
            }
        },
    },
};

async function initSetup() {
    ffBackend.version().then((version) => {
        store.state.backendVersion = version;
        console.info('Loaded folkfriend backend version', version);
    });

    await ffBackend.setupTuneIndex();
}
</script>

<style>
.v-list > a {
    text-decoration: none;
}

h1 {
    color: var(--v-secondary-base);
}

html,
body {
    overscroll-behavior-y: contain;
}

.viewContainerWrapper {
    display: block;
    max-width: min(90vh, 90vw);
    padding-left: 0;
    padding-right: 0;
    margin-left: auto;
    margin-right: auto;
}
</style>
