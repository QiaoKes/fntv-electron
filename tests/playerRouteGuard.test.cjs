const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { PLAYER_ROUTE_GUARD_SCRIPT } = require('../dest/main/common/playerRouteGuardScript.js');
const {
    PLAYER_ROUTE_ATTRIBUTE,
    PLAYER_ROUTE_EVENT,
} = require('../dest/modules/playback/playerRoute.js');

const GUID = '0123456789abcdef0123456789abcdef';

function createPage() {
    const calls = [];
    const listeners = new Map();
    const attributes = new Map();

    class FakeEvent {
        constructor(type, init = {}) {
            this.type = type;
            this.cancelable = init.cancelable === true;
            this.defaultPrevented = false;
        }

        preventDefault() {
            if (this.cancelable) this.defaultPrevented = true;
        }
    }

    const documentElement = {
        setAttribute(name, value) {
            attributes.set(name, String(value));
        },
        removeAttribute(name) {
            attributes.delete(name);
        },
        getAttribute(name) {
            return attributes.has(name) ? attributes.get(name) : null;
        },
    };

    const historyPrototype = {
        pushState(state, unused, url) {
            calls.push({ method: 'pushState', state, url });
        },
        replaceState(state, unused, url) {
            calls.push({ method: 'replaceState', state, url });
        },
    };
    const history = Object.create(historyPrototype);

    const window = {
        history,
        document: { documentElement },
        CustomEvent: FakeEvent,
        addEventListener(type, listener) {
            const bucket = listeners.get(type) ?? [];
            bucket.push(listener);
            listeners.set(type, bucket);
        },
        dispatchEvent(event) {
            for (const listener of listeners.get(event.type) ?? []) listener(event);
            return !event.defaultPrevented;
        },
    };

    const context = vm.createContext({
        window,
        document: window.document,
        CustomEvent: FakeEvent,
    });
    const inject = () => vm.runInContext(PLAYER_ROUTE_GUARD_SCRIPT, context);

    return { window, calls, documentElement, inject };
}

test('passes the navigation through when nobody takes over', () => {
    const page = createPage();
    page.inject();

    page.window.history.pushState({ a: 1 }, '', `/v/movie/${GUID}`);

    assert.deepEqual(page.calls, [{ method: 'pushState', state: { a: 1 }, url: `/v/movie/${GUID}` }]);
});

test('blocks the navigation and exposes the target url when a listener takes over', () => {
    const page = createPage();
    page.inject();
    const seen = [];
    page.window.addEventListener(PLAYER_ROUTE_EVENT, (event) => {
        seen.push(page.documentElement.getAttribute(PLAYER_ROUTE_ATTRIBUTE));
        event.preventDefault();
    });

    page.window.history.replaceState(null, '', `/v/video/${GUID}`);

    assert.deepEqual(seen, [`/v/video/${GUID}`]);
    assert.equal(page.calls.length, 0);
    assert.equal(page.documentElement.getAttribute(PLAYER_ROUTE_ATTRIBUTE), null);
});

test('keeps the original call when the navigation has no url', () => {
    const page = createPage();
    page.inject();
    let events = 0;
    page.window.addEventListener(PLAYER_ROUTE_EVENT, () => {
        events += 1;
    });

    page.window.history.pushState({ a: 1 }, '');

    assert.equal(events, 0);
    assert.deepEqual(page.calls, [{ method: 'pushState', state: { a: 1 }, url: undefined }]);
});

test('does not wrap history twice when injected again', () => {
    const page = createPage();
    page.inject();
    page.inject();

    page.window.history.pushState(null, '', `/v/video/${GUID}`);

    assert.equal(page.calls.length, 1);
});
