/** @jest-environment jsdom */

export {};

import {makeHydratableStore, makePreference, makeStore} from './helpers';

const USER_PREFERENCES_PREFIX = 'enhanced_emojis';

function makeLifecycleStore() {
    const baseStore = makeHydratableStore('en');
    const subscribers = new Set<() => void>();
    const store = {
        getState: baseStore.getState,
        setPreferences: baseStore.setPreferences,
        subscribe: jest.fn((listener: () => void) => {
            subscribers.add(listener);
            return () => subscribers.delete(listener);
        }),
        emitChange: (): void => subscribers.forEach((listener) => listener()),
    };

    return {store, subscribers};
}

describe('EnhancedEmojisPlugin post classification', () => {
    beforeEach(() => {
        jest.resetModules();
        jest.useFakeTimers();
        document.documentElement.className = '';
        document.documentElement.removeAttribute('style');
        document.body.innerHTML = '';
        Object.assign(window, {
            registerPlugin: jest.fn(),
        });
    });

    afterEach(() => {
        jest.runOnlyPendingTimers();
        jest.clearAllTimers();
        jest.useRealTimers();
        document.documentElement.className = '';
        document.documentElement.removeAttribute('style');
        document.body.innerHTML = '';
    });

    test('classifier runs after effective config is resolved on initial load', async () => {
        document.body.innerHTML = '<div class="post-message__text">Hello <span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span></div>';
        const fetch = jest.fn(async () => ({
            ok: true,
            json: async () => ({
                enableEnhancedPostEmojis: true,
                enableEnhancedReactionEmojis: false,
                enableDeveloperMode: false,
            }),
        }));

        Object.assign(global, {fetch});

        const {default: EnhancedEmojisPlugin} = require('../src/plugin');
        const plugin = new EnhancedEmojisPlugin();
        const store = makeStore({
            [`${USER_PREFERENCES_PREFIX}--enableEnhancedEmojis`]: makePreference('enableEnhancedEmojis', 'true'),
            [`${USER_PREFERENCES_PREFIX}--postEmojiSize`]: makePreference('postEmojiSize', 'large'),
            [`${USER_PREFERENCES_PREFIX}--inlinePostEmojiSize`]: makePreference('inlinePostEmojiSize', 'medium'),
        }, 'en');

        await plugin.initialize({
            registerUserSettings: jest.fn(),
            registerTranslations: jest.fn(),
        } as never, store as never);

        const emoji = document.body.querySelector('.emoticon') as HTMLElement;
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(true);
        plugin.uninitialize();
    });

    test('custom emoji classifier runs when style attributes are updated', async () => {
        document.body.innerHTML = '<div class="post-message__text">Hello <span class="emoticon"></span></div>';
        const fetch = jest.fn(async () => ({
            ok: true,
            json: async () => ({
                enableEnhancedPostEmojis: true,
                enableEnhancedReactionEmojis: false,
                enableDeveloperMode: false,
            }),
        }));

        Object.assign(global, {fetch});

        const {default: EnhancedEmojisPlugin} = require('../src/plugin');
        const plugin = new EnhancedEmojisPlugin();
        const store = makeStore({
            [`${USER_PREFERENCES_PREFIX}--enableEnhancedEmojis`]: makePreference('enableEnhancedEmojis', 'true'),
        }, 'en');

        await plugin.initialize({
            registerUserSettings: jest.fn(),
            registerTranslations: jest.fn(),
        } as never, store as never);

        const emoji = document.body.querySelector('.emoticon') as HTMLElement;
        emoji.setAttribute('style', 'background-image:url(/api/v4/emoji/cat)');
        await Promise.resolve();

        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(true);
        plugin.uninitialize();
    });

    test('runtime logs use the central helper and do not include message contents', async () => {
        document.body.innerHTML = '<div class="post-message__text">Secret message <span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span></div>';
        const fetch = jest.fn(async () => ({
            ok: true,
            json: async () => ({
                enableEnhancedPostEmojis: true,
                enableEnhancedReactionEmojis: false,
                enableDeveloperMode: true,
            }),
        }));
        const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);

        Object.assign(global, {fetch});

        const {default: EnhancedEmojisPlugin} = require('../src/plugin');
        const plugin = new EnhancedEmojisPlugin();
        const store = makeStore({
            [`${USER_PREFERENCES_PREFIX}--enableEnhancedEmojis`]: makePreference('enableEnhancedEmojis', 'true'),
            [`${USER_PREFERENCES_PREFIX}--postEmojiSize`]: makePreference('postEmojiSize', 'large'),
            [`${USER_PREFERENCES_PREFIX}--inlinePostEmojiSize`]: makePreference('inlinePostEmojiSize', 'medium'),
        }, 'en');

        await plugin.initialize({
            registerUserSettings: jest.fn(),
            registerTranslations: jest.fn(),
        } as never, store as never);

        const postLog = consoleLog.mock.calls.find(([eventName]) => eventName === '[Enhanced Emojis Debug] post_emojis_applied');
        expect(postLog?.[1]).toEqual(expect.objectContaining({
            affectedElementCount: 1,
            postMode: 'inline',
            standardSelectedSize: '48px',
            customSelectedSize: '48px',
        }));
        expect(JSON.stringify(postLog?.[1])).not.toContain('Secret message');
        plugin.uninitialize();
    });

    test('deactivation during configuration loading leaves no active plugin state', async () => {
        let resolveFetch: ((response: {ok: boolean; json: () => Promise<object>}) => void) | undefined;
        const fetch = jest.fn(() => new Promise((resolve) => {
            resolveFetch = resolve;
        }));
        Object.assign(global, {fetch});

        const {default: EnhancedEmojisPlugin} = require('../src/plugin');
        const plugin = new EnhancedEmojisPlugin();
        const {store, subscribers} = makeLifecycleStore();
        const registerTranslations = jest.fn();
        const initialization = plugin.initialize({registerUserSettings: jest.fn(), registerTranslations} as never, store as never);

        plugin.uninitialize();
        resolveFetch?.({ok: true, json: async () => ({enableCustomPostEmojis: true})});
        await initialization;

        expect(subscribers.size).toBe(0);
        expect(registerTranslations).not.toHaveBeenCalled();
        expect(document.documentElement.classList.contains('enhanced-emojis-custom-posts-enabled')).toBe(false);
        expect(jest.getTimerCount()).toBe(0);
    });

    test('master disable and deactivation remove DOM state, observers, and timers', async () => {
        document.body.innerHTML = `
            <div class="post-message__text">Hello <span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span></div>
            <div class="post-message__text"><span class="emoticon emoticon--unicode">🙂</span></div>
            <span class="Reaction"><img class="Reaction__emoji emoticon" src="/static/emoji/1f604.png"></span>
        `;
        Object.assign(global, {fetch: jest.fn(async () => ({ok: true, json: async () => ({enableDeveloperMode: true})}))});

        const {default: EnhancedEmojisPlugin} = require('../src/plugin');
        const plugin = new EnhancedEmojisPlugin();
        const {store, subscribers} = makeLifecycleStore();
        const enabledPreferences = {
            [`${USER_PREFERENCES_PREFIX}--enableEnhancedEmojis`]: makePreference('enableEnhancedEmojis', 'true'),
        };
        store.setPreferences(enabledPreferences);
        await plugin.initialize({registerUserSettings: jest.fn(), registerTranslations: jest.fn()} as never, store as never);
        jest.advanceTimersByTime(0);

        const root = document.documentElement;
        const emoji = document.querySelector<HTMLElement>('.post-message__text .emoticon') as HTMLElement;
        expect(subscribers.size).toBe(1);
        expect(root.classList.contains('enhanced-emojis-developer-mode')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(true);
        expect(document.querySelectorAll('html.enhanced-emojis-developer-mode.enhanced-emojis-custom-posts-enabled .enhanced-emojis-custom-post-emoji')).toHaveLength(1);

        store.setPreferences({
            [`${USER_PREFERENCES_PREFIX}--enableEnhancedEmojis`]: makePreference('enableEnhancedEmojis', 'false'),
        });
        store.emitChange();

        expect(root.classList.contains('enhanced-emojis-custom-posts-enabled')).toBe(false);
        expect(root.classList.contains('enhanced-emojis-standard-posts-enabled')).toBe(false);
        expect(root.classList.contains('enhanced-emojis-custom-reactions-enabled')).toBe(false);
        expect(root.classList.contains('enhanced-emojis-standard-reactions-enabled')).toBe(false);
        expect(root.classList.contains('enhanced-emojis-developer-mode')).toBe(false);
        expect(document.querySelectorAll('html.enhanced-emojis-developer-mode .enhanced-emojis-custom-post-emoji')).toHaveLength(0);
        expect(document.querySelectorAll('.enhanced-emojis-post-emoji-inline, .enhanced-emojis-post-emoji-standalone')).toHaveLength(0);
        expect(jest.getTimerCount()).toBe(0);

        document.body.insertAdjacentHTML('beforeend', '<div class="post-message__text"><span class="emoticon emoticon--unicode">🙂</span></div>');
        await Promise.resolve();
        expect(document.querySelectorAll('.enhanced-emojis-standard-post-emoji')).toHaveLength(0);

        store.setPreferences(enabledPreferences);
        store.emitChange();
        expect(document.querySelectorAll('.enhanced-emojis-standard-post-emoji')).toHaveLength(2);

        plugin.uninitialize();
        expect(subscribers.size).toBe(0);
        expect(jest.getTimerCount()).toBe(0);
        expect(document.querySelectorAll('.enhanced-emojis-custom-post-emoji, .enhanced-emojis-standard-post-emoji')).toHaveLength(0);
        for (const className of ['enhanced-emojis-enabled', 'enhanced-emojis-developer-mode', 'enhanced-emojis-custom-posts-enabled', 'enhanced-emojis-standard-posts-enabled', 'enhanced-emojis-custom-reactions-enabled', 'enhanced-emojis-standard-reactions-enabled']) {
            expect(root.classList.contains(className)).toBe(false);
        }
        for (const property of [
            '--enhanced-emojis-custom-post-size',
            '--enhanced-emojis-custom-inline-post-size',
            '--enhanced-emojis-standard-post-size',
            '--enhanced-emojis-standard-inline-post-size',
            '--enhanced-emojis-custom-reaction-size',
            '--enhanced-emojis-standard-reaction-size',
            ...['custom', 'standard'].flatMap((emojiType) => [
                `--enhanced-emojis-${emojiType}-reaction-chip-padding-inline`,
                `--enhanced-emojis-${emojiType}-reaction-chip-padding-block`,
                `--enhanced-emojis-${emojiType}-reaction-chip-gap`,
                `--enhanced-emojis-${emojiType}-reaction-chip-min-height`,
            ]),
        ]) {
            expect(root.style.getPropertyValue(property)).toBe('');
        }

        document.body.insertAdjacentHTML('beforeend', '<div class="post-message__text"><span class="emoticon emoticon--unicode">🙂</span></div>');
        await Promise.resolve();
        expect(document.querySelectorAll('.enhanced-emojis-standard-post-emoji')).toHaveLength(0);
    });

    test('reinitialization does not retain subscriptions or duplicate navigation observers', async () => {
        document.body.innerHTML = '<div class="post-message__text"><span class="emoticon emoticon--unicode">🙂</span></div>';
        Object.assign(global, {fetch: jest.fn(async () => ({ok: true, json: async () => ({enableDeveloperMode: true})}))});
        const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);

        const {default: EnhancedEmojisPlugin} = require('../src/plugin');
        const plugin = new EnhancedEmojisPlugin();
        const {store, subscribers} = makeLifecycleStore();
        store.setPreferences({
            [`${USER_PREFERENCES_PREFIX}--enableEnhancedEmojis`]: makePreference('enableEnhancedEmojis', 'true'),
        });
        const registry = {registerUserSettings: jest.fn(), registerTranslations: jest.fn()};

        await plugin.initialize(registry as never, store as never);
        await plugin.initialize(registry as never, store as never);
        expect(jest.getTimerCount()).toBe(2);
        jest.advanceTimersByTime(0);
        expect(subscribers.size).toBe(1);

        for (const message of ['Hi', 'Welcome', 'Again']) {
            const priorPostLogs = consoleLog.mock.calls.filter(([eventName]) => eventName === '[Enhanced Emojis Debug] post_emojis_applied').length;
            document.body.innerHTML = `<div class="post-message__text">${message} <span class="emoticon" style="background-image:url(/static/emoji/1f604.png)"></span></div>`;

            // Each navigation must settle before the next observer count is checked.
            // eslint-disable-next-line no-await-in-loop
            await Promise.resolve();

            expect(document.querySelector('.enhanced-emojis-standard-post-emoji.enhanced-emojis-post-emoji-inline')).not.toBeNull();
            expect(consoleLog.mock.calls.filter(([eventName]) => eventName === '[Enhanced Emojis Debug] post_emojis_applied')).toHaveLength(priorPostLogs + 1);
            expect(jest.getTimerCount()).toBe(1);
        }

        plugin.uninitialize();
        expect(subscribers.size).toBe(0);
        expect(jest.getTimerCount()).toBe(0);
    });

    test('an older configuration response cannot replace a newer initialization', async () => {
        let resolveFirstFetch: ((response: {ok: boolean; json: () => Promise<object>}) => void) | undefined;
        const fetch = jest.fn().mockImplementationOnce(() => new Promise((resolve) => {
            resolveFirstFetch = resolve;
        })).mockImplementationOnce(async () => ({
            ok: true,
            json: async () => ({enableCustomPostEmojis: false, enableStandardPostEmojis: true}),
        }));
        Object.assign(global, {fetch});

        const {default: EnhancedEmojisPlugin} = require('../src/plugin');
        const plugin = new EnhancedEmojisPlugin();
        const {store, subscribers} = makeLifecycleStore();
        store.setPreferences({
            [`${USER_PREFERENCES_PREFIX}--enableEnhancedEmojis`]: makePreference('enableEnhancedEmojis', 'true'),
        });
        const registry = {registerUserSettings: jest.fn(), registerTranslations: jest.fn()};

        const olderInitialization = plugin.initialize(registry as never, store as never);
        await plugin.initialize(registry as never, store as never);
        resolveFirstFetch?.({ok: true, json: async () => ({enableCustomPostEmojis: true, enableStandardPostEmojis: false})});
        await olderInitialization;

        expect(subscribers.size).toBe(1);
        expect(document.documentElement.classList.contains('enhanced-emojis-custom-posts-enabled')).toBe(false);
        expect(document.documentElement.classList.contains('enhanced-emojis-standard-posts-enabled')).toBe(true);
        expect(registry.registerTranslations).toHaveBeenCalledTimes(1);

        plugin.uninitialize();
    });
});
