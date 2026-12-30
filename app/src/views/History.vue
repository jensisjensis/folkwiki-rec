<template>
    <v-container class="viewContainerWrapper">
        <h1 class="my-2">
            History
        </h1>

        <v-list class="resultsTable">
            <HistoryRow
                v-for="historyRow in historyRowsProps"
                :key="`${historyRow.timestamp}`"
                :name="historyRow.name"
                :aliases="historyRow.aliases"
                :descriptor="historyRow.descriptor"
                :timestamp="historyRow.timestamp"
                :url="historyRow.url"
            />
        </v-list>
    </v-container>
</template>

<script>
import eventBus from '@/eventBus';
import store from '@/services/store';
import HistoryRow from '@/components/HistoryRow';
import utils from '@/js/utils';
import { tuneUrl } from '@/js/tuneUrl';
import {
    getFolkwikiSettingID as resolveFolkwikiSettingID,
} from '@/js/folkwikiSettingID';

const TRANSPOSER_ORIGIN = 'https://www.abctransposer.de';

export default {
    name: 'HistoryView',

    components: {
        HistoryRow,
    },

    data() {
        return {
            historyItems: [],
            historyRowsProps: [],
        };
    },

    created() {
        eventBus.$emit('parentViewActivated');

        store.getHistoryItems().then((historyItems) => {
            this.historyItems = historyItems.filter(
                historyItem =>
                    historyItem.result &&
                    !historyItem.result.contour,
            );

            this.historyRowsProps = this.historyItems.map((historyItem) => {
                const result = historyItem.result || {};
                const setting = result.setting || {};
                const url = this.getHistoryUrl(result, setting);

                if (!url) {
                    console.warn('[History: keine URL erzeugt]', {
                        setting,
                        result,
                    });
                }

                return {
                    name: utils.parseDisplayableName(
                        result.displayName || '',
                    ),
                    aliases: (result.aliases || []).map(alias =>
                        utils.parseDisplayableName(alias),
                    ),
                    descriptor: utils.parseDisplayableDescription(setting),
                    timestamp: historyItem.timestamp,
                    url: url || '',
                };
            });
        });
    },

    methods: {
        getHistoryUrl(result, setting) {
            const source = String(result.source || 'folkwiki').toLowerCase();
            const savedUrl =
                typeof result.url === 'string'
                    ? result.url.trim()
                    : '';

            // Bei anderen Quellen die vollständig gespeicherte URL
            // bevorzugen, zum Beispiel für Spillefolk.
            if (
                source !== 'folkwiki' &&
                savedUrl
            ) {
                return savedUrl;
            }

            // Abctransposer-Einträge: Link mit Tunebook und Tune-/Set-Index.
            if (setting.tunebook) {
                const params = new URLSearchParams();
                params.set('tunebook', setting.tunebook);

                if (setting.group) {
                    params.set('set', setting.group);

                    if (
                        setting.settuneindex !== undefined &&
                        setting.settuneindex !== null
                    ) {
                        params.set(
                            'settuneindex',
                            setting.settuneindex,
                        );
                    }

                    return `${TRANSPOSER_ORIGIN}/index.php?${params.toString()}`;
                }

                if (
                    setting.index !== undefined &&
                    setting.index !== null
                ) {
                    params.set('tune', setting.index);
                    return `${TRANSPOSER_ORIGIN}/index.php?${params.toString()}`;
                }

                console.warn(
                    '[History: Abctransposer-Eintrag ohne Tune- oder Set-Index]',
                    setting,
                );

                return null;
            }

            // Fremde Einträge ohne gespeicherte URL nicht als
            // Folkwiki-IDs interpretieren.
            if (
                source.includes('akkerboom') ||
                source.includes('spillefolk')
            ) {
                return null;
            }

            // Folkwiki-Link aus der numerischen setting_id erzeugen.
            // Diese Prüfung kommt vor einer eventuell alten gespeicherten
            // Folkwiki-URL, damit alte Slug-URLs nicht weiterverwendet werden.
            const settingID = resolveFolkwikiSettingID({
                ...result,
                setting,
            });

            if (settingID !== null) {
                return tuneUrl(settingID);
            }

            // Rückfall für ältere Einträge, bei denen keine numerische
            // Folkwiki-ID mehr auflösbar ist.
            return savedUrl || null;
        },
    },
};
</script>

<style scoped>
</style>
