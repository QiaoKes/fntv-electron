import { PLAYER_ROUTE_ATTRIBUTE, PLAYER_ROUTE_EVENT } from '../../modules/playback/playerRoute';

/**
 * 注入到页面主世界的播放器路由守卫脚本。
 *
 * 包装 `history.pushState` / `history.replaceState`，在真正跳转前把目标地址写入 `<html>` 属性
 * 并派发可取消事件，由 preload 同步决定是否由 MPV 接管：监听方调用 `preventDefault()` 即表示
 * 接管，此时不执行原跳转。
 *
 * 脚本保持幂等，重复注入不会叠加包装。
 */
export const PLAYER_ROUTE_GUARD_SCRIPT = `(() => {
    const GUARD_FLAG = '__fntvPlayerRouteGuard';
    const ROUTE_ATTRIBUTE = '${PLAYER_ROUTE_ATTRIBUTE}';
    const ROUTE_EVENT = '${PLAYER_ROUTE_EVENT}';

    const prototype = Object.getPrototypeOf(window.history);
    if (!prototype || prototype[GUARD_FLAG]) return;

    const wrap = (method) => {
        const original = prototype[method];
        if (typeof original !== 'function') return;

        prototype[method] = function (state, unused, url) {
            const root = document.documentElement;
            if (!root || url === undefined || url === null) {
                return original.apply(this, arguments);
            }

            let takeover = false;
            root.setAttribute(ROUTE_ATTRIBUTE, String(url));
            try {
                takeover = !window.dispatchEvent(new CustomEvent(ROUTE_EVENT, { cancelable: true }));
            } finally {
                root.removeAttribute(ROUTE_ATTRIBUTE);
            }

            if (takeover) return undefined;
            return original.apply(this, arguments);
        };
    };

    wrap('pushState');
    wrap('replaceState');
    prototype[GUARD_FLAG] = true;
})();`;
