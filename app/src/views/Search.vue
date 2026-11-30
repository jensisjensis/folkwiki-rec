<template>
    <div class="search">
        <router-link to="/" class="search-title">
            Folkwiki - search by recording
        </router-link>

        <RecorderButton
            ref="recorderButton"
            class="mx-auto my-xl-5 pt-5"
            @clickFileUpload="$refs.fileUpload.click()"
        />

        <input
            id="audio-upload"
            ref="fileUpload"
            type="file"
            accept="audio/*"
            style="display: none"
            @change="audioFileChanged"
        >

        <v-container>
            <v-row
                wrap
                justify="center"
            >
                <v-col
                    class="mx-5 pt-8 pb-0"
                    sm="6"
                    md="8"
                >
                    <v-text-field
                        v-model="textQuery"
                        label="Search by name"
                        solo
                        @keypress.enter="nameQuery"
                    >
                        <template #append>
                            <v-icon @click="nameQuery">
                                {{ icons.magnify }}
                            </v-icon>
                        </template>
                    </v-text-field>
                </v-col>
            </v-row>
        </v-container>

        <v-container class="tuneProgress">
            <v-progress-linear
                :class="{ Transparent: indexLoaded }"
                indeterminate
                rounded
            />
        </v-container>

        <v-snackbar
            v-model="snackbar"
            class="text-center"
            :timeout="3000"
        >
            {{ snackbarText }}
        </v-snackbar>
    </div>
</template>

<script>
import RecorderButton from '@/components/RecorderButton';
import ffBackend from '@/services/backend';
import audioService from '@/services/audio';
import store from '@/services/store';
import eventBus from '@/eventBus';
import { mdiMagnify, mdiTimerOutline, mdiTimerOffOutline } from '@mdi/js';

export default {
    name: 'SearchView',

    components: {
        RecorderButton,
    },

    data: function () {
        return {
            snackbar: null,
            snackbarText: null,

            textQuery: '',
            offlineButton: true,
            indexLoaded: store.state.indexLoaded,
            contourQueryStarted: false,

            icons: {
                magnify: mdiMagnify,
                timerOutline: mdiTimerOutline,
                timerOffOutline: mdiTimerOffOutline,
            },
        };
    },

    created: function () {
        eventBus.$emit('parentViewActivated');

        if (this.indexLoaded) {
            this.runUrlContourQuery();
        } else {
            eventBus.$on('indexLoaded', this.onIndexLoaded);
        }

        eventBus.$on('searchError', this.onSearchError);
    },

    beforeDestroy: function () {
        eventBus.$off('indexLoaded', this.onIndexLoaded);
        eventBus.$off('searchError', this.onSearchError);
    },

    methods: {
        onIndexLoaded() {
            this.indexLoaded = true;
            this.runUrlContourQuery();
        },

        onSearchError(errorMsg) {
            this.snackbar = true;
            this.snackbarText = errorMsg || 'An error occurred';
        },

        async runUrlContourQuery() {
            if (!this.indexLoaded || this.contourQueryStarted) {
                return;
            }

            const routeContour =
                this.$route &&
                this.$route.query &&
                this.$route.query.contour;

            const urlContour = new URLSearchParams(window.location.search)
                .get('contour');

            const contourValue = Array.isArray(routeContour)
                ? routeContour[0]
                : routeContour;

            const contour = String(contourValue || urlContour || '').trim();

            if (!contour) {
                return;
            }

            this.contourQueryStarted = true;

            try {
                const results = await ffBackend.runTranscriptionQuery(contour);
                store.state.lastResults = results;
                this.$router.push({ name: 'results' });
                eventBus.$emit('childViewActivated');
            } catch (error) {
                console.error(error);
                this.snackbar = true;
                this.snackbarText =
                    error.message || 'The contour search failed';
            }
        },

        nameQuery() {
            if (this.textQuery.length < 2) {
                this.snackbar = true;
                this.snackbarText = 'The search query is too short';
                return;
            }

            ffBackend.runNameQuery(this.textQuery).then((results) => {
                store.state.lastResults = results;
                this.$router.push({ name: 'results' });
                eventBus.$emit('childViewActivated');
            });
        },

        placeholderMethod() {
            console.debug('placeholder action');
        },

        advancedMode(mode) {
            store.userSettings.advancedMode = mode;
        },

        async audioFileChanged(e) {
            try {
                store.setSearchState(store.searchStates.WORKING);

                console.time('file-upload');
                const file = e.target.files[0];
                const url = URL.createObjectURL(file);
                const audioData = await audioService.urlToTimeDomainData(url);
                console.timeEnd('file-upload');

                console.time('feed-pcm-signal');
                await ffBackend.feedEntirePCMSignal(audioData);
                console.timeEnd('feed-pcm-signal');

                await ffBackend.submitFilledBuffer();
            } catch (e) {
                console.error(e);
            } finally {
                store.setSearchState(store.searchStates.READY);
            }
        },
    },
};
</script>

<style scoped>
.search-title {
    display: block;
    margin: 20px auto 0;
    text-align: center;
    font-size: 1.5rem;
    font-weight: bold;
    color: inherit;
    text-decoration: none;
}

.tuneProgress {
    max-width: 50%;
    opacity: 1;
}

.Transparent {
    opacity: 0;
}

.noFlexGrow {
    flex-grow: 0;
}
</style>
