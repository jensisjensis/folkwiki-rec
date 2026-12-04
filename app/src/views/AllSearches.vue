<template>
    <v-container class="viewContainerWrapper">
        <template v-if="pageContent">
            <h1 class="my-2">
                {{ pageContent.title }}
            </h1>

            <p class="introduction">
                {{ pageContent.introduction }}
            </p>

            <section
                v-for="(section, sectionIndex) in pageContent.sections"
                :key="section.id || `section-${sectionIndex}`"
                class="search-section"
            >
                <h2 v-if="section.heading" class="my-2">
                    {{ section.heading }}
                </h2>

                <p v-if="section.description">
                    {{ section.description }}
                </p>

                <v-list
                    v-if="section.searches.length"
                    class="searches-list"
                >
                    <v-list-item
                        v-for="(search, searchIndex) in section.searches"
                        :key="search.id || `${search.name}-${searchIndex}`"
                        :href="search.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="search-link"
                    >
                        <v-list-item-content>
                            <v-list-item-title class="search-link-title">
                                {{ search.name }}
                            </v-list-item-title>
                        </v-list-item-content>
                    </v-list-item>
                </v-list>
            </section>
        </template>

        <p v-else-if="searchesError" class="searches-error">
            {{ searchesError }}
        </p>

        <p v-else>
            Loading searches…
        </p>

        <iframe
            ref="allSearchesFrame"
            title="All Searches data"
            src="https://jensisjensis.github.io/spillefolk-rec/search-by-recording.html"
            class="hidden-search-frame"
            tabindex="-1"
            aria-hidden="true"
            @load="requestSearches"
        />
    </v-container>
</template>

<script>
const SEARCHES_DATA_ORIGIN = 'https://jensisjensis.github.io';

export default {
    name: 'AllSearchesView',

    data() {
        return {
            pageContent: null,
            searchesError: '',
            requestId: null,
        };
    },

    created() {
        window.addEventListener('message', this.handleSearchesMessage);
    },

    beforeDestroy() {
        window.removeEventListener('message', this.handleSearchesMessage);
    },

    methods: {
        requestSearches() {
            const frame = this.$refs.allSearchesFrame;

            if (!frame || !frame.contentWindow) {
                this.searchesError = 'The searches list could not be loaded.';
                return;
            }

            this.requestId =
                `allsearches-${Date.now()}-${Math.random().toString(36).slice(2)}`;

            frame.contentWindow.postMessage(
                {
                    type: 'allsearches:request',
                    requestId: this.requestId,
                },
                SEARCHES_DATA_ORIGIN,
            );
        },

        handleSearchesMessage(event) {
            const frame = this.$refs.allSearchesFrame;

            if (event.origin !== SEARCHES_DATA_ORIGIN) {
                return;
            }

            if (!frame || event.source !== frame.contentWindow) {
                return;
            }

            const message = event.data;

            if (
                !message ||
                message.type !== 'allsearches:response' ||
                message.requestId !== this.requestId ||
                !this.isValidPageContent(message.content)
            ) {
                return;
            }

            this.pageContent = this.sanitizePageContent(message.content);
            this.searchesError = '';
        },

        isValidPageContent(content) {
            if (
                !content ||
                typeof content.title !== 'string' ||
                typeof content.introduction !== 'string' ||
                !Array.isArray(content.sections)
            ) {
                return false;
            }

            return content.sections.every((section) => {
                if (
                    !section ||
                    typeof section.heading !== 'string' ||
                    typeof section.description !== 'string' ||
                    !Array.isArray(section.searches)
                ) {
                    return false;
                }

                return section.searches.every((search) => {
                    if (
                        !search ||
                        typeof search.name !== 'string' ||
                        typeof search.url !== 'string'
                    ) {
                        return false;
                    }

                    try {
                        const url = new URL(search.url);
                        return url.protocol === 'https:' ||
                            url.protocol === 'http:';
                    } catch (error) {
                        return false;
                    }
                });
            });
        },

        sanitizePageContent(content) {
            return {
                title: content.title,
                introduction: content.introduction,
                sections: content.sections.map((section) => ({
                    id: section.id || section.heading,
                    heading: section.heading,
                    description: section.description,
                    searches: section.searches.map((search) => ({
                        id: search.id || search.name,
                        name: search.name,
                        url: search.url,
                    })),
                })),
            };
        },
    },
};
</script>

<style scoped>
.hidden-search-frame {
    position: absolute;
    width: 1px;
    height: 1px;
    left: -10000px;
    border: 0;
}

.introduction {
    white-space: pre-line;
}

.search-section {
    margin-top: 2rem;
}

.search-section h2 {
    color: #d4135b;
}

.searches-list {
    margin-top: 1rem;
}

.search-link {
    height: auto;
    min-height: 48px;
    text-decoration: none;
}

.search-link:nth-child(odd) {
    background: #efefef;
}

.search-link ::v-deep .search-link-title {
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
    overflow-wrap: anywhere;
    line-height: 1.4;
}

.searches-error {
    color: #b00020;
}
</style>
