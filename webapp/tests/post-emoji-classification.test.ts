/** @jest-environment jsdom */

import type {EnhancedEmojisEffectiveConfig} from 'config';
import {classifyAllPostEmojiContainers, classifyPostEmojiMutations, clearPostEmojiClassification} from 'features/posts/post-emoji-classifier';
import PostEmojiFeature from 'features/posts/post-emoji-feature';

const BASE_CONFIG: EnhancedEmojisEffectiveConfig = {
    enableDeveloperMode: false,
    enableCustomPostEmojis: false,
    enableCustomReactionEmojis: false,
    enableStandardPostEmojis: false,
    enableStandardReactionEmojis: false,
    customPostEmojiSize: '32px',
    customInlinePostEmojiSize: '20px',
    customReactionEmojiSize: '20px',
    standardPostEmojiSize: '32px',
    standardInlinePostEmojiSize: '20px',
    standardReactionEmojiSize: '20px',
};

const POST_EMOJI_SELECTOR = '.post-message__text .emoticon';
const CUSTOM_POST_SELECTOR = `html.enhanced-emojis-custom-posts-enabled ${POST_EMOJI_SELECTOR}.enhanced-emojis-custom-post-emoji`;
const STANDARD_POST_SELECTOR = `html.enhanced-emojis-standard-posts-enabled ${POST_EMOJI_SELECTOR}.enhanced-emojis-standard-post-emoji`;

function createPostMessageHtml(content: string): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `<div class="post-message__text">${content}</div>`;
    return wrapper;
}

function getEmojiElements(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll('.emoticon'));
}

describe('post emoji classification', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('standalone custom emoji uses the standalone class', () => {
        const root = createPostMessageHtml('<span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span>');
        document.body.appendChild(root);

        classifyAllPostEmojiContainers(root);

        const [emoji] = getEmojiElements(root);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(false);
        expect(emoji.classList.contains('enhanced-emojis-custom-post-emoji')).toBe(true);
    });

    test('multiple custom emoji-only message uses the standalone class', () => {
        const root = createPostMessageHtml(
            '<span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span> <span class="emoticon" style="background-image:url(/api/v4/emoji/dog)"></span>',
        );
        document.body.appendChild(root);

        classifyAllPostEmojiContainers(root);

        for (const emoji of getEmojiElements(root)) {
            expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(true);
            expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(false);
        }
    });

    test('inline custom emoji with text uses the inline class', () => {
        const root = createPostMessageHtml('Hello <span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span>');
        document.body.appendChild(root);

        classifyAllPostEmojiContainers(root);

        const [emoji] = getEmojiElements(root);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(false);
    });

    test('inline custom emoji with punctuation uses the inline class', () => {
        const root = createPostMessageHtml('<span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span> wow!');
        document.body.appendChild(root);

        classifyAllPostEmojiContainers(root);

        const [emoji] = getEmojiElements(root);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(false);
    });

    test.each([
        '<span class="emoticon" style="background-image:url(/static/emoji/1f604.png)"></span>',
        '<span class="emoticon emoticon--unicode">😮‍💨</span>',
    ])('standard standalone emoji uses the standalone and standard classes', (content) => {
        const root = createPostMessageHtml(content);
        document.body.appendChild(root);

        classifyAllPostEmojiContainers(root);

        const [emoji] = getEmojiElements(root);
        expect(emoji.classList.contains('enhanced-emojis-standard-post-emoji')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(false);
    });

    test('standard emoji inside normal text uses the inline class', () => {
        const root = createPostMessageHtml('Hello <span class="emoticon" style="background-image:url(/static/emoji/1f604.png)"></span>');
        document.body.appendChild(root);

        classifyAllPostEmojiContainers(root);

        const [emoji] = getEmojiElements(root);
        expect(emoji.classList.contains('enhanced-emojis-standard-post-emoji')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(true);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(false);
    });

    test('mixed custom and standard emoji-only posts remain standalone', () => {
        const root = createPostMessageHtml('<span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span> <span class="emoticon emoticon--unicode">😀</span>');
        document.body.appendChild(root);

        classifyAllPostEmojiContainers(root);

        for (const emoji of getEmojiElements(root)) {
            expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(true);
        }
    });

    test('unknown emoticons are not classified', () => {
        const root = createPostMessageHtml('<span class="emoticon" style="background-image:url(/images/icon.png)"></span>');
        document.body.appendChild(root);

        expect(classifyAllPostEmojiContainers(root).matched).toBe(0);

        const [emoji] = getEmojiElements(root);
        expect(emoji.classList.contains('enhanced-emojis-standard-post-emoji')).toBe(false);
        expect(emoji.classList.contains('enhanced-emojis-custom-post-emoji')).toBe(false);
    });

    test('style attribute mutations on custom emoji nodes trigger reclassification of the post container', () => {
        const root = createPostMessageHtml('Hello <span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span>');
        document.body.appendChild(root);

        const emoji = root.querySelector('span.emoticon') as HTMLElement;
        const mutationRecord = {
            addedNodes: [],
            attributeName: 'style',
            attributeNamespace: null,
            nextSibling: null,
            oldValue: '',
            previousSibling: null,
            removedNodes: [],
            target: emoji,
            type: 'attributes',
        } as unknown as MutationRecord;

        const containers = classifyPostEmojiMutations([mutationRecord]);
        expect(Array.from(containers)).toEqual([root.querySelector('.post-message__text')]);
    });

    test('clearing classification removes shared layout and type-specific classes', () => {
        const root = createPostMessageHtml('Hello <span class="emoticon enhanced-emojis-custom-post-emoji enhanced-emojis-standard-post-emoji enhanced-emojis-post-emoji-inline enhanced-emojis-post-emoji-standalone" style="background-image:url(/api/v4/emoji/cat)"></span>');
        document.body.appendChild(root);

        clearPostEmojiClassification(root);

        const [emoji] = getEmojiElements(root);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(false);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-standalone')).toBe(false);
        expect(emoji.classList.contains('enhanced-emojis-custom-post-emoji')).toBe(false);
        expect(emoji.classList.contains('enhanced-emojis-standard-post-emoji')).toBe(false);
    });
});

describe('post emoji feature gates', () => {
    afterEach(() => {
        document.documentElement.className = '';
        document.documentElement.removeAttribute('style');
        document.body.innerHTML = '';
    });

    test.each([
        [true, true],
        [true, false],
        [false, true],
        [false, false],
    ])('custom=%s and standard=%s independently control post styling', (enableCustomPostEmojis, enableStandardPostEmojis) => {
        document.body.innerHTML = `
            <div class="post-message__text">
                <span class="emoticon" style="background-image:url(/api/v4/emoji/cat)"></span>
                <span class="emoticon emoticon--unicode">🙂</span>
            </div>
            <div class="post-message__text">
                Hello <span class="emoticon" style="background-image:url(/api/v4/emoji/dog)"></span>
                <span class="emoticon" style="background-image:url(/static/emoji/1f604.png)"></span>
            </div>
        `;

        const feature = new PostEmojiFeature();
        feature.start(document.documentElement, {...BASE_CONFIG, enableCustomPostEmojis, enableStandardPostEmojis});

        const emojis = Array.from(document.querySelectorAll(POST_EMOJI_SELECTOR));
        const classificationActive = enableCustomPostEmojis || enableStandardPostEmojis;
        expect(emojis).toHaveLength(4);
        expect(document.querySelectorAll(CUSTOM_POST_SELECTOR)).toHaveLength(enableCustomPostEmojis ? 2 : 0);
        expect(document.querySelectorAll(STANDARD_POST_SELECTOR)).toHaveLength(enableStandardPostEmojis ? 2 : 0);
        expect(emojis.slice(0, 2).every((emoji) => emoji.classList.contains('enhanced-emojis-post-emoji-standalone'))).toBe(classificationActive);
        expect(emojis.slice(2).every((emoji) => emoji.classList.contains('enhanced-emojis-post-emoji-inline'))).toBe(classificationActive);
        expect(emojis[0].classList.contains('enhanced-emojis-custom-post-emoji')).toBe(classificationActive);
        expect(emojis[1].classList.contains('enhanced-emojis-standard-post-emoji')).toBe(classificationActive);

        feature.stop();
    });

    test('standard-only classification handles delayed emoji rendering and gate changes', async () => {
        document.body.innerHTML = '<div class="post-message__text">Hello <span class="emoticon"></span></div>';
        const feature = new PostEmojiFeature();
        const emoji = document.querySelector<HTMLElement>(POST_EMOJI_SELECTOR) as HTMLElement;

        feature.start(document.documentElement, {...BASE_CONFIG, enableStandardPostEmojis: true});
        emoji.setAttribute('style', 'background-image:url(/static/emoji/1f604.png)');
        await Promise.resolve();
        expect(emoji.matches(`${STANDARD_POST_SELECTOR}.enhanced-emojis-post-emoji-inline`)).toBe(true);

        feature.update({...BASE_CONFIG, enableCustomPostEmojis: true});
        expect(document.querySelectorAll(STANDARD_POST_SELECTOR)).toHaveLength(0);
        expect(document.querySelectorAll(CUSTOM_POST_SELECTOR)).toHaveLength(0);

        feature.update(BASE_CONFIG);
        expect(emoji.classList.contains('enhanced-emojis-standard-post-emoji')).toBe(false);
        expect(emoji.classList.contains('enhanced-emojis-post-emoji-inline')).toBe(false);

        emoji.setAttribute('style', 'background-image:url(/api/v4/emoji/cat)');
        await Promise.resolve();
        expect(emoji.classList.contains('enhanced-emojis-custom-post-emoji')).toBe(false);

        feature.update({...BASE_CONFIG, enableCustomPostEmojis: true});
        expect(emoji.matches(`${CUSTOM_POST_SELECTOR}.enhanced-emojis-post-emoji-inline`)).toBe(true);
        expect(document.querySelectorAll(STANDARD_POST_SELECTOR)).toHaveLength(0);

        feature.stop();
        expect(emoji.classList.contains('enhanced-emojis-custom-post-emoji')).toBe(false);
    });
});
