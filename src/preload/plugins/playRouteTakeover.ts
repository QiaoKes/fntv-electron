import { ipcRenderer } from 'electron';
import logger from '../core/logger';
import { getPlayButtonConfig, isMpvTakeoverEnabled } from '../core/playback';
import { parsePlayerRoute } from '../core/playTarget';
import { PLAYER_ROUTE_ATTRIBUTE, PLAYER_ROUTE_EVENT } from '../../modules/playback/playerRoute';
import type { PlayMovieData } from '../core/types';

/**
 * 播放器路由接管
 *
 * NAS 端改版会调整播放按钮的 DOM 结构、文案与图标，按钮特征匹配容易再次失效；
 * 这里改为监听主世界守卫派发的路由事件：命中播放器路由且已开启"使用 MPV 播放"时，
 * 同步阻止跳转并交给 MPV 播放，MPV 无法启动时回退到飞牛自带播放器。
 */

const TAKEOVER_CHANNEL = 'play-movie-takeover';
const TAKEOVER_TIMEOUT_MS = 20000;

interface TakeoverResult {
    handled?: boolean;
}

function resolveRouteUrl(url: string): string {
    try {
        return new URL(url, window.location.href).href;
    } catch {
        return url;
    }
}

async function requestTakeover(playData: PlayMovieData, fallbackUrl: string): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
        const result = await Promise.race<TakeoverResult | undefined>([
            ipcRenderer.invoke(TAKEOVER_CHANNEL, playData),
            new Promise<never>((_resolve, reject) => {
                timer = setTimeout(() => reject(new Error('MPV 接管播放超时')), TAKEOVER_TIMEOUT_MS);
            }),
        ]);

        if (result?.handled === true) return;
        logger.warn('MPV 未能接管播放，回退到内置播放器:', playData.id);
    } catch (error) {
        logger.error('MPV 接管播放失败，回退到内置播放器:', error);
    } finally {
        if (timer) clearTimeout(timer);
    }

    // 整页跳转到播放器路由，交给飞牛自带播放器
    window.location.assign(fallbackUrl);
}

function handlePlayerRoute(event: Event): void {
    const url = document.documentElement.getAttribute(PLAYER_ROUTE_ATTRIBUTE);
    if (!url) return;

    const target = parsePlayerRoute(url, window.location.href);
    if (!target) return;

    // 已经在播放器页（自动连播、选集切换等）时保持原生播放，避免与 MPV 双重播放
    if (parsePlayerRoute(window.location.href)) return;

    if (!isMpvTakeoverEnabled()) return;

    // 同步告知主世界守卫：这次跳转由 MPV 接管
    event.preventDefault();

    void requestTakeover({ id: target.itemGuid, sourceIndex: 0 }, resolveRouteUrl(url));
}

window.addEventListener(PLAYER_ROUTE_EVENT, handlePlayerRoute);

// 提前拉取播放偏好，保证用户点击播放时能同步判断是否接管
getPlayButtonConfig().catch((error: unknown) => {
    logger.error('读取播放按钮配置失败:', error);
});

export {};
