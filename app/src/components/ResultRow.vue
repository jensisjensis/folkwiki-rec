<template>
    <a
        class="result-link"
        :href="resultHref"
        target="_blank"
        rel="noopener noreferrer"
    >
        <v-container
            v-ripple
            @click="addToHistory"
        >
            <div
                v-if="setting.tunebook"
                class="tunebook-label"
            >
                {{ setting.tunebook }}
            </div>

            <v-row class="pt-1 pb-0">
                <v-col class="py-0 title-row">
                    <h2 class="main-title">
                        {{ name }}
                        <span
                            v-if="hasSetGroup"
                            class="set-group"
                        >
                            in the set <strong>{{ groupName }}</strong>
                        </span>
                    </h2>

                    <span
                        v-if="displayableAliases.length"
                        class="alias-list"
                    >
                        {{ displayableAliases.join(' · ') }}
                    </span>
                </v-col>
            </v-row>

            <v-row class="pb-2 pt-0">
                <v-col class="py-0 descriptor">
                    {{ descriptor }}
                </v-col>

                <v-col
                    v-show="score !== null"
                    class="py-0 text-right score"
                    :style="`color: ${scoreColour};`"
                >
                    {{ scoreLabel }}
                </v-col>
            </v-row>
        </v-container>
    </a>
</template>

<script>
import utils from '@/js/utils.js';
import store from '@/services/store.js';
import { HistoryItem } from '@/js/schema';
import { tuneUrl } from '@/js/tuneUrl';
import {
    getFolkwikiSettingID as resolveFolkwikiSettingID,
} from '@/js/folkwikiSettingID';

const FOLKWIKI_TUNE_BASE = 'http://www.folkwiki.se/Musik/';

export default {
    name: 'ResultRow',

    props: {
        setting: {
            type: Object,
            required: true,
        },
        displayName: {
            type: String,
            required: true,
        },
        aliases: {
            type: Array,
            default: () => [],
            required: false,
        },
        settingID: {
            type: [String, Number],
            default: null,
            required: false,
        },
        score: {
            type: Number,
            default: null,
            required: false,
        },
        resultUrl: {
            type: String,
            default: null,
            required: false,
        },
        source: {
            type: String,
            default: 'folkwiki',
            required: false,
        },
    },

    computed: {
        resolvedSettingID() {
            const source = String(this.source || '').toLowerCase();

            if (source === 'folkwiki') {
                return resolveFolkwikiSettingID({
                    setting: this.setting,
                    settingID: this.settingID,
                });
            }

            return this.settingID || this.setting.tune_id || null;
        },

        asturTradUrl() {
            // Abctransposer benötigt das vollständige Settingobjekt
            // mit tunebook und index, nicht nur die tune_id.
            if (
                String(this.source || '').toLowerCase() ===
                'abctransposer'
            ) {
                return tuneUrl(this.setting);
            }

            const tuneID = this.resolvedSettingID;

            if (tuneID === null || tuneID === '') {
                return null;
            }

            return tuneUrl(String(tuneID));
        },

        resultHref() {
            // Eine vollständige URL aus dem Treffer hat Vorrang.
            if (
                typeof this.resultUrl === 'string' &&
                this.resultUrl.trim()
            ) {
                return this.resultUrl.trim();
            }

            const source = String(this.source || '').toLowerCase();

            if (source === 'folkwiki') {
                const settingID = this.resolvedSettingID;
                const id = settingID === null || settingID === undefined
                    ? ''
                    : String(settingID).trim();

                // Bei numerischer setting_id direkt zum Folkwiki-Eintrag.
                // Ohne erkannte ID bleibt wenigstens der Basislink anklickbar.
                return /^\d+$/.test(id)
                    ? `${FOLKWIKI_TUNE_BASE}${encodeURIComponent(id)}`
                    : FOLKWIKI_TUNE_BASE;
            }

            // Fremde Quellen nicht mit einer Folkwiki-ID verlinken.
            if (
                source.includes('akkerboom') ||
                source.includes('spillefolk')
            ) {
                return null;
            }

            return this.asturTradUrl;
        },

        descriptor() {
            return utils.parseDisplayableDescription(this.setting);
        },

        name() {
            return utils.parseDisplayableName(this.displayName);
        },

        hasSetGroup() {
            return this.setting.settuneindex !== undefined &&
                this.setting.settuneindex !== null &&
                Boolean(this.setting.group);
        },

        groupName() {
            if (!this.setting.group) {
                return '';
            }

            return utils.parseDisplayableName(this.setting.group);
        },

        displayableAliases() {
            return this.aliases.map(alias =>
                utils.parseDisplayableName(alias),
            );
        },

        scoreLabel() {
            if (this.score > 0.65) {
                return 'Much similar';
            } else if (this.score > 0.5) {
                return 'Similar';
            } else if (this.score > 0.2) {
                return 'Possible';
            } else if (this.score > 0) {
                return 'Not very likely';
            }

            return 'No match';
        },

        scoreColour() {
            let x = this.score;
            x = Math.min(0.7, x);
            x = Math.max(0.0, x);
            x = x / 0.7;

            const a = '#CC1111';
            const b = '#11CC11';

            return utils.lerpColor(a, b, x);
        },
    },

    methods: {
        addToHistory() {
            store.addToHistory(new HistoryItem({
                settingID: this.resolvedSettingID,
                setting: this.setting,
                displayName: this.displayName,
                aliases: this.aliases,
                url: this.resultHref || '',
                source: this.source,
            }));
        },
    },
};
</script>

<style scoped>
.result-link {
    display: block;
    width: 100%;
    color: inherit;
    text-decoration: none;
}

.tunebook-label {
    display: block;
    box-sizing: border-box;
    min-height: 1.4em;
    margin-bottom: 4px;
    padding: 2px 0;
    text-align: left;
    font-size: 0.85rem;
    line-height: 1.4;
    color: #777;
    overflow: visible;
    transform: translateY(-3px);
}

.title-row {
    min-width: 0;
}

.main-title {
    margin: 0;
    white-space: normal;
    overflow-wrap: anywhere;
}

.set-group {
    display: block;
    font-size: 0.75em;
    font-weight: normal;
}

.set-group strong {
    font-weight: bold;
}

.alias-list {
    font-size: 1.1em;
    color: #666;
    white-space: normal;
    overflow-wrap: anywhere;
}

.descriptor {
    font-style: italic;
}

.descriptor::first-letter {
    text-transform: uppercase;
}

.score {
    font-weight: bolder;
    font-style: italic;
}

.resultsTable a div {
    background: inherit;
}
</style>
