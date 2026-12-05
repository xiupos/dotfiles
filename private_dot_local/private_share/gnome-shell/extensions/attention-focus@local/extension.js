import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export default class AttentionFocusExtension extends Extension {
    enable() {
        const focus = (_display, window) => Main.activateWindow(window);
        this._ids = ['window-demands-attention', 'window-marked-urgent']
            .map(signal => global.display.connect(signal, focus));
    }

    disable() {
        this._ids.forEach(id => global.display.disconnect(id));
        this._ids = null;
    }
}
