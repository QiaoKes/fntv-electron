import { BrowserWindow } from 'electron';
import * as log from '../../modules/logger';
import { PLAYER_ROUTE_GUARD_SCRIPT } from './playerRouteGuardScript';

/**
 * 安装播放器路由守卫
 *
 * 每次文档加载完成后把守卫脚本注入页面主世界（不受页面 CSP 限制），
 * 让 preload 能在页面跳转到播放器路由时接管 MPV 播放。
 */
export function installPlayerRouteGuard(mainWindow: BrowserWindow): void {
    const inject = (): void => {
        const webContents = mainWindow.webContents;
        if (webContents.isDestroyed()) return;

        webContents.executeJavaScript(PLAYER_ROUTE_GUARD_SCRIPT).catch((error: unknown) => {
            log.warn('注入播放器路由守卫失败:', error);
        });
    };

    mainWindow.webContents.on('dom-ready', inject);
    mainWindow.webContents.on('did-finish-load', inject);
}
